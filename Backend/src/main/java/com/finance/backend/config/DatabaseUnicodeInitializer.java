package com.finance.backend.config;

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
import java.util.Set;

/**
 * Tự động chuyển toàn bộ các cột chữ (VARCHAR/CHAR/TEXT) trong các bảng nghiệp vụ SQL Server
 * sang NVARCHAR (xử lý cả trường hợp vướng Default Constraint) và dùng PreparedStatement.setNString
 * khôi phục tiếng Việt + Emoji cho các danh mục bị lỗi dấu "?".
 */
@Component
public class DatabaseUnicodeInitializer implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DatabaseUnicodeInitializer.class);

    private static final Set<String> TARGET_TABLES = Set.of(
            "categories", "transactions", "savings_jars", "user_accounts", "budgets", "monthly_incomes"
    );

    // Các cột ASCII thuần có gắn Unique/Hash không cần đổi
    private static final Set<String> SKIP_COLUMNS = Set.of(
            "username", "password_hash", "pincode_hash"
    );

    // Dung ma Unicode hex de khong phu thuoc encoding luc IDE hoac Maven bien dich
    private static final String NAME_FOOD = "\u0102n u\u1ED1ng";             // Ăn uống
    private static final String ICON_FOOD = "\uD83C\uDF5C";                  // 🍜
    private static final String NAME_TRAVEL = "\u0110i l\u1EA1i";            // Đi lại
    private static final String ICON_TRAVEL = "\uD83D\uDEF5";                // 🛵
    private static final String NAME_SHOPPING = "Mua s\u1EAFm";              // Mua sắm
    private static final String ICON_SHOPPING = "\uD83D\uDECD\uFE0F";        // 🛍️
    private static final String NAME_ENTERTAIN = "Gi\u1EA3i tr\u00ED";       // Giải trí
    private static final String ICON_ENTERTAIN = "\uD83C\uDFAE";             // 🎮
    private static final String NAME_SALARY = "L\u01B0\u01A1ng";             // Lương
    private static final String ICON_SALARY = "\uD83D\uDCBC";                // 💼
    private static final String NAME_BONUS = "Th\u01B0\u1EDFng / Th\u00EAm"; // Thưởng / Thêm
    private static final String ICON_BONUS = "\uD83C\uDF81";                 // 🎁
    private static final String ICON_DEFAULT_EXPENSE = "\uD83D\uDCCC";       // 📌
    private static final String ICON_DEFAULT_INCOME = "\uD83D\uDCB0";        // 💰

    private final DataSource dataSource;

    public DatabaseUnicodeInitializer(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @Override
    public void run(ApplicationArguments args) {
        try (Connection connection = dataSource.getConnection()) {
            connection.setAutoCommit(true);
            String product = connection.getMetaData().getDatabaseProductName();
            if (product != null && product.toLowerCase(Locale.ROOT).contains("sql server")) {
                upgradeAllVarcharColumnsSqlServer(connection);
            }
            repairCorruptedCategoriesJdbc(connection);
        } catch (Exception ex) {
            log.error("[UNICODE-FIX] Lỗi khi kiểm tra/nâng cấp Unicode cho DB: {}", ex.getMessage(), ex);
        }
    }

    private record LegacyColumn(String schema, String table, String column, String dataType, int maxLength, boolean nullable) {}

    private void upgradeAllVarcharColumnsSqlServer(Connection connection) {
        List<LegacyColumn> legacyColumns = new ArrayList<>();
        String query = """
                SELECT TABLE_SCHEMA, TABLE_NAME, COLUMN_NAME, DATA_TYPE,
                       ISNULL(CHARACTER_MAXIMUM_LENGTH, 255) AS MAX_LEN,
                       IS_NULLABLE
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE DATA_TYPE IN ('varchar', 'char', 'text')
                """;

        try (Statement stmt = connection.createStatement();
             ResultSet rs = stmt.executeQuery(query)) {
            while (rs.next()) {
                String table = rs.getString("TABLE_NAME");
                String column = rs.getString("COLUMN_NAME");
                if (table == null || column == null) continue;
                if (!TARGET_TABLES.contains(table.toLowerCase(Locale.ROOT))) continue;
                if (SKIP_COLUMNS.contains(column.toLowerCase(Locale.ROOT))) continue;

                legacyColumns.add(new LegacyColumn(
                        rs.getString("TABLE_SCHEMA"),
                        table,
                        column,
                        rs.getString("DATA_TYPE"),
                        rs.getInt("MAX_LEN"),
                        "YES".equalsIgnoreCase(rs.getString("IS_NULLABLE"))
                ));
            }
        } catch (Exception ex) {
            log.error("[UNICODE-FIX] Không thể đọc INFORMATION_SCHEMA.COLUMNS: {}", ex.getMessage());
            return;
        }

        for (LegacyColumn col : legacyColumns) {
            try {
                dropDefaultConstraintIfExists(connection, col.schema(), col.table(), col.column());
                String lengthPart = (col.maxLength() < 0 || col.maxLength() > 4000 || "text".equalsIgnoreCase(col.dataType()))
                        ? "MAX"
                        : String.valueOf(Math.max(col.maxLength(), 50));
                String nullPart = col.nullable() ? "NULL" : "NOT NULL";
                String alterSql = "ALTER TABLE [" + col.schema() + "].[" + col.table() + "] "
                        + "ALTER COLUMN [" + col.column() + "] NVARCHAR(" + lengthPart + ") " + nullPart;
                try (Statement alterStmt = connection.createStatement()) {
                    alterStmt.execute(alterSql);
                    log.info("[UNICODE-FIX] Đã đổi cột [{}.{}].[{}] từ {} sang NVARCHAR({}) {}",
                            col.schema(), col.table(), col.column(), col.dataType(), lengthPart, nullPart);
                }
            } catch (Exception ex) {
                log.error("[UNICODE-FIX] Không thể đổi cột {}.{}: {}", col.table(), col.column(), ex.getMessage());
            }
        }
    }

    private void dropDefaultConstraintIfExists(Connection connection, String schema, String table, String column) {
        String findDefaultSql = """
                SELECT dc.name
                FROM sys.default_constraints dc
                JOIN sys.columns c ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
                JOIN sys.tables t ON t.object_id = c.object_id
                JOIN sys.schemas s ON s.schema_id = t.schema_id
                WHERE s.name = ? AND t.name = ? AND c.name = ?
                """;
        try (PreparedStatement ps = connection.prepareStatement(findDefaultSql)) {
            ps.setString(1, schema);
            ps.setString(2, table);
            ps.setString(3, column);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    String constraintName = rs.getString(1);
                    try (Statement dropStmt = connection.createStatement()) {
                        dropStmt.execute("ALTER TABLE [" + schema + "].[" + table + "] DROP CONSTRAINT [" + constraintName + "]");
                        log.info("[UNICODE-FIX] Đã gỡ Default Constraint [{}] trên {}.{}", constraintName, table, column);
                    }
                }
            }
        } catch (Exception ignored) {
        }
    }

    private record CategoryFix(long id, String name, String icon) {}

    private void repairCorruptedCategoriesJdbc(Connection connection) {
        List<CategoryFix> fixes = new ArrayList<>();
        try (Statement stmt = connection.createStatement();
             ResultSet rs = stmt.executeQuery("SELECT id, name, icon, type FROM categories")) {
            while (rs.next()) {
                long id = rs.getLong("id");
                String rawName = rs.getNString("name");
                String rawIcon = rs.getNString("icon");
                String type = rs.getString("type");

                String trimmedName = rawName == null ? "" : rawName.trim();
                String trimmedIcon = rawIcon == null ? "" : rawIcon.trim();

                String fixedName = resolveRestoredName(trimmedName);
                String fixedIcon = resolveRestoredIcon(fixedName, trimmedIcon, type);

                if (!fixedName.equals(rawName) || !fixedIcon.equals(rawIcon)) {
                    fixes.add(new CategoryFix(id, fixedName, fixedIcon));
                }
            }
        } catch (Exception ex) {
            log.warn("[UNICODE-FIX] Không thể quét bảng categories: {}", ex.getMessage());
            return;
        }

        if (fixes.isEmpty()) return;

        try (PreparedStatement ps = connection.prepareStatement("UPDATE categories SET name = ?, icon = ? WHERE id = ?")) {
            for (CategoryFix fix : fixes) {
                ps.setNString(1, fix.name());
                ps.setNString(2, fix.icon());
                ps.setLong(3, fix.id());
                ps.addBatch();
            }
            ps.executeBatch();
            log.info("[UNICODE-FIX] Đã khôi phục tiếng Việt & Emoji cho {} danh mục.", fixes.size());
        } catch (Exception ex) {
            log.error("[UNICODE-FIX] Không thể cập nhật lại bảng categories: {}", ex.getMessage());
        }
    }

    private static String resolveRestoredName(String name) {
        String lower = name.toLowerCase(Locale.ROOT);
        if (lower.equals("an u?ng") || lower.equals("?n u?ng") || lower.equals("an uong") || lower.matches("^[a\u0103\\?]n\\s+u.+ng$")) {
            return NAME_FOOD;
        }
        if (lower.contains("i l?i") || lower.equals("di lai") || lower.matches("^[\u0111\u00F0d\\?]i\\s+l.+i$")) {
            return NAME_TRAVEL;
        }
        if (lower.equals("mua s?m") || lower.equals("mua sam") || lower.matches("^mua\\s+s.+m$")) {
            return NAME_SHOPPING;
        }
        if (lower.startsWith("gi?i tr") || lower.equals("giai tri") || lower.matches("^gi.+i\\s+tr.+$")) {
            return NAME_ENTERTAIN;
        }
        if (lower.equals("lu?ng") || lower.equals("l??ng") || lower.equals("luong")) {
            return NAME_SALARY;
        }
        if ((lower.startsWith("thu?ng") || lower.startsWith("th??ng") || lower.startsWith("thuong")) && lower.contains("/")) {
            return NAME_BONUS;
        }
        return name;
    }

    private static String resolveRestoredIcon(String resolvedName, String currentIcon, String type) {
        boolean corrupted = currentIcon.isEmpty() || currentIcon.contains("?");
        if (!corrupted) return currentIcon;

        if (NAME_FOOD.equals(resolvedName)) return ICON_FOOD;
        if (NAME_TRAVEL.equals(resolvedName)) return ICON_TRAVEL;
        if (NAME_SHOPPING.equals(resolvedName)) return ICON_SHOPPING;
        if (NAME_ENTERTAIN.equals(resolvedName)) return ICON_ENTERTAIN;
        if (NAME_SALARY.equals(resolvedName)) return ICON_SALARY;
        if (NAME_BONUS.equals(resolvedName)) return ICON_BONUS;
        return "income".equalsIgnoreCase(type) ? ICON_DEFAULT_INCOME : ICON_DEFAULT_EXPENSE;
    }
}
