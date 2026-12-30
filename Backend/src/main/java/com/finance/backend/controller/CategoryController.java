package com.finance.backend.controller;

import com.finance.backend.entity.Category;
import com.finance.backend.repository.BudgetRepository;
import com.finance.backend.repository.CategoryRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/categories")
public class CategoryController {
    private static final Set<String> VALID_TYPES = Set.of("expense", "income");

    private final CategoryRepository repository;
    private final BudgetRepository budgetRepository;

    public CategoryController(CategoryRepository repository, BudgetRepository budgetRepository) {
        this.repository = repository;
        this.budgetRepository = budgetRepository;
    }

    @GetMapping
    public List<Category> getAllCategories(HttpServletRequest request) {
        return repository.findByUserId(authenticatedUserId(request));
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
