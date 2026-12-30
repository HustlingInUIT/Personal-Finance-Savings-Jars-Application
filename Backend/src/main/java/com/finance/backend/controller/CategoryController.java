package com.finance.backend.controller;

import com.finance.backend.entity.Category;
import com.finance.backend.entity.Transaction;
import com.finance.backend.repository.BudgetRepository;
import com.finance.backend.repository.CategoryRepository;
import com.finance.backend.repository.TransactionRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

@RestController
@RequestMapping("/api/categories")
public class CategoryController {
    private static final Set<String> VALID_TYPES = Set.of("expense", "income");

    private final CategoryRepository repository;
    private final BudgetRepository budgetRepository;
    private final TransactionRepository transactionRepository;

    public CategoryController(CategoryRepository repository, BudgetRepository budgetRepository,
                              TransactionRepository transactionRepository) {
        this.repository = repository;
        this.budgetRepository = budgetRepository;
        this.transactionRepository = transactionRepository;
    }

    @GetMapping
    public List<Category> getAllCategories(HttpServletRequest request) {
        return repository.findByUserId(authenticatedUserId(request));
    }

    @GetMapping("/usage")
    public Map<Long, Long> getCategoryUsage(HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        Map<Long, Long> counts = new HashMap<>();
        for (Transaction tx : transactionRepository.findByUserId(userId)) {
            if (tx.getCategoryId() != null) {
                counts.merge(tx.getCategoryId(), 1L, Long::sum);
            }
        }
        return counts;
    }

    @PostMapping
    public Category createCategory(@RequestBody Category category, HttpServletRequest request) {
        if (category == null || category.getName() == null || category.getName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập tên danh mục.");
        }
        String type = category.getType() == null ? "expense" : category.getType().trim();
        if (!VALID_TYPES.contains(type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Loại danh mục không hợp lệ.");
        }
        String trimmedName = category.getName().trim();
        Long userId = authenticatedUserId(request);
        boolean duplicate = repository.findByUserId(userId).stream()
                .anyMatch(existing -> type.equals(existing.getType())
                        && existing.getName() != null
                        && existing.getName().trim().equalsIgnoreCase(trimmedName));
        if (duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Danh mục này đã tồn tại.");
        }

        category.setId(null);
        category.setName(trimmedName);
        category.setIcon(category.getIcon() == null || category.getIcon().isBlank() ? "\uD83D\uDCCC" : category.getIcon().trim());
        category.setType(type);
        category.setUserId(userId);
        return repository.save(category);
    }

    @PutMapping("/{id}")
    public Category updateCategory(@PathVariable Long id, @RequestBody Category payload, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        Category existing = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Danh mục không tồn tại."));
        if (!userId.equals(existing.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền sửa danh mục này.");
        }
        if (payload == null || payload.getName() == null || payload.getName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập tên danh mục.");
        }

        String trimmedName = payload.getName().trim();
        String type = existing.getType();
        boolean duplicate = repository.findByUserId(userId).stream()
                .filter(other -> !Objects.equals(other.getId(), id))
                .anyMatch(other -> type.equals(other.getType())
                        && other.getName() != null
                        && other.getName().trim().equalsIgnoreCase(trimmedName));
        if (duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên danh mục này đã tồn tại.");
        }

        existing.setName(trimmedName);
        if (payload.getIcon() != null && !payload.getIcon().isBlank()) {
            existing.setIcon(payload.getIcon().trim());
        }
        return repository.save(existing);
    }

    @Transactional
    @DeleteMapping("/{id}")
    public void deleteCategory(@PathVariable Long id, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        Category category = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Danh mục không tồn tại."));
        if (!userId.equals(category.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xóa danh mục này.");
        }
        budgetRepository.deleteByUserIdAndCategoryId(userId, id);
        repository.delete(category);
    }

    private Long authenticatedUserId(HttpServletRequest request) {
        Object value = request.getAttribute("authenticatedUserId");
        if (value == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Chưa đăng nhập.");
        return (Long) value;
    }
}
