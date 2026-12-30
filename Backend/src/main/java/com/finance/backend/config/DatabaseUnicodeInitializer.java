package com.finance.backend.config;

import com.finance.backend.entity.Category;
import com.finance.backend.repository.CategoryRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Tự động chuyển các cột VARCHAR cũ trong SQL Server sang NVARCHAR (do Hibernate ddl-auto=update
 * không tự đổi kiểu cột đã tồn tại) và khôi phục tiếng Việt + Emoji cho các danh mục mặc định bị lỗi "?".
 */
@Component
public class DatabaseUnicodeInitializer implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DatabaseUnicodeInitializer.class);

    private record ColumnSpec(String table, String column, String definition) {}

    private static final List<ColumnSpec> UNICODE_COLUMNS = List.of(
            new ColumnSpec("categories", "name", "NVARCHAR(100) NULL"),
            new ColumnSpec("categories", "icon", "NVARCHAR(20) NULL"),
            new ColumnSpec("categories", "type", "NVARCHAR(20) NULL"),
            new ColumnSpec("transactions", "note", "NVARCHAR(300) NULL"),
            new ColumnSpec("transactions", "type", "NVARCHAR(20) NULL"),
            new ColumnSpec("transactions", "date", "NVARCHAR(20) NULL"),
            new ColumnSpec("savings_jars", "name", "NVARCHAR(200) NULL"),
            new ColumnSpec("savings_jars", "deadline", "NVARCHAR(20) NULL"),
            new ColumnSpec("user_accounts", "full_name", "NVARCHAR(100) NOT NULL"),
            new ColumnSpec("budgets", "period_type", "NVARCHAR(50) NULL"),
            new ColumnSpec("monthly_incomes", "month", "NVARCHAR(50) NULL")
    );

    private record DefaultCategoryPattern(String regex, String exactName, String restoredIcon) {}

    private static final List<DefaultCategoryPattern> DEFAULT_PATTERNS = List.of(
            new DefaultCategoryPattern("^[aă\\?]n\\s+u[ốo\\?]ng$", "Ăn uống", "🍜"),
            new DefaultCategoryPattern("^[đðd\\?]i\\s+l[ạa\\?]i$", "Đi lại", "🛵"),
            new DefaultCategoryPattern("^mua\\s+s[ắa\\?]m$", "Mua sắm", "🛍️"),
            new DefaultCategoryPattern("^gi[ảa\\?]i\\s+tr[íi\\?]$", "Giải trí", "🎮"),
            new DefaultCategoryPattern("^l[ưu\\?][ơo\\?]ng$", "Lương", "💼"),
            new DefaultCategoryPattern("^th[ưu\\?][ởo\\?]ng\\s*/\\s*th[êe\\?]m$", "Thưởng / Thêm", "🎁")
    );

    private final DataSource dataSource;
    private final CategoryRepository categoryRepository;

    public DatabaseUnicodeInitializer(DataSource dataSource, CategoryRepository categoryRepository) {
        this.dataSource = dataSource;
        this.categoryRepository = categoryRepository;
    }

    @Override
    public void run(ApplicationArguments args) {
        upgradeSqlServerColumnsToNvarchar();
        repairCorruptedCategories();
    }

    private void upgradeSqlServerColumnsToNvarchar() {
        try (Connection connection = dataSource.getConnection()) {
            String product = connection.getMetaData().getDatabaseProductName();
            if (product == null || !product.toLowerCase(Locale.ROOT).contains("sql server")) {
                return;
            }

            String checkSql = """
                    SELECT DATA_TYPE
                    FROM INFORMATION_SCHEMA.COLUMNS
                    WHERE TABLE_NAME = ? AND COLUMN_NAME = ?
                    """;

            for (ColumnSpec spec : UNICODE_COLUMNS) {
                try (PreparedStatement ps = connection.prepareStatement(checkSql)) {
                    ps.setString(1, spec.table());
                    ps.setString(2, spec.column());
                    try (ResultSet rs = ps.executeQuery()) {
                        if (rs.next() && "varchar".equalsIgnoreCase(rs.getString("DATA_TYPE"))) {
                            String alterSql = "ALTER TABLE [" + spec.table() + "] ALTER COLUMN ["
                                    + spec.column() + "] " + spec.definition();
                            try (Statement stmt = connection.createStatement()) {
                                stmt.execute(alterSql);
                                log.info("Đã nâng cấp cột {}.{} từ VARCHAR sang {}",
                                        spec.table(), spec.column(), spec.definition());
                            }
                        }
                    }
                } catch (Exception colEx) {
                    log.warn("Không thể chuyển đổi cột {}.{}: {}", spec.table(), spec.column(), colEx.getMessage());
                }
            }
        } catch (Exception ex) {
            log.warn("Bỏ qua bước kiểm tra cột NVARCHAR khi khởi động: {}", ex.getMessage());
        }
    }

    private void repairCorruptedCategories() {
        try {
            List<Category> allCategories = categoryRepository.findAll();
            List<Category> dirty = new ArrayList<>();

            for (Category category : allCategories) {
                String rawName = category.getName() == null ? "" : category.getName().trim();
                String lowerName = rawName.toLowerCase(Locale.ROOT);
                String rawIcon = category.getIcon() == null ? "" : category.getIcon().trim();
                boolean iconCorrupted = rawIcon.isEmpty() || rawIcon.matches("^\\?+$");
                boolean changed = false;

                for (DefaultCategoryPattern pattern : DEFAULT_PATTERNS) {
                    if (lowerName.matches(pattern.regex())) {
                        if (!pattern.exactName().equals(rawName)) {
                            category.setName(pattern.exactName());
                            changed = true;
                        }
                        if (iconCorrupted) {
                            category.setIcon(pattern.restoredIcon());
                            iconCorrupted = false;
                            changed = true;
                        }
                        break;
                    }
                }

                if (iconCorrupted) {
                    category.setIcon("income".equals(category.getType()) ? "💰" : "📌");
                    changed = true;
                }

                if (changed) {
                    dirty.add(category);
                }
            }

            if (!dirty.isEmpty()) {
                categoryRepository.saveAll(dirty);
                log.info("Đã tự động khôi phục tiếng Việt & Emoji cho {} danh mục bị lỗi font.", dirty.size());
            }
        } catch (Exception ex) {
            log.warn("Không thể tự động sửa dữ liệu danh mục bị lỗi font: {}", ex.getMessage());
        }
    }
}
