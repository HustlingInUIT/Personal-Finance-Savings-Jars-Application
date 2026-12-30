package com.finance.backend.repository;

import com.finance.backend.entity.Budget;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BudgetRepository extends JpaRepository<Budget, Long> {
    List<Budget> findByUserId(Long userId);
    Optional<Budget> findByUserIdAndCategoryIdAndPeriodType(Long userId, Long categoryId, String periodType);
    void deleteByUserIdAndCategoryId(Long userId, Long categoryId);
    void deleteByUserId(Long userId);
}
