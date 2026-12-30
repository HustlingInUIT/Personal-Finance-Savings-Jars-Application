package com.finance.backend.repository;

import com.finance.backend.entity.MonthlyIncome;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MonthlyIncomeRepository extends JpaRepository<MonthlyIncome, Long> {
    Optional<MonthlyIncome> findByUserIdAndMonth(Long userId, String month);
    void deleteByUserId(Long userId);
}
