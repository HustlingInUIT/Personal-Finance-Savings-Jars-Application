package com.finance.backend.controller;

import com.finance.backend.entity.Budget;
import com.finance.backend.entity.Category;
import com.finance.backend.entity.JarAllocation;
import com.finance.backend.entity.MonthlyIncome;
import com.finance.backend.entity.SavingsJar;
import com.finance.backend.entity.Transaction;
import com.finance.backend.repository.BudgetRepository;
import com.finance.backend.repository.CategoryRepository;
import com.finance.backend.repository.JarAllocationRepository;
import com.finance.backend.repository.SavingsJarRepository;
import com.finance.backend.repository.TransactionRepository;
import com.finance.backend.service.WalletBalanceService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

@RestController
@RequestMapping("/api/finance")
public class FinanceController {
    private static final Set<String> VALID_PERIODS = Set.of("daily", "monthly");

    private final BudgetRepository budgetRepository;
    private final CategoryRepository categoryRepository;
    private final SavingsJarRepository jarRepository;
    private final JarAllocationRepository allocationRepository;
    private final TransactionRepository transactionRepository;
    private final WalletBalanceService walletBalanceService;
    private final Clock clock;

    public FinanceController(BudgetRepository budgetRepository, CategoryRepository categoryRepository,
                             SavingsJarRepository jarRepository, JarAllocationRepository allocationRepository,
                             TransactionRepository transactionRepository,
                             WalletBalanceService walletBalanceService, Clock clock) {
        this.budgetRepository = budgetRepository;
        this.categoryRepository = categoryRepository;
        this.jarRepository = jarRepository;
        this.allocationRepository = allocationRepository;
        this.transactionRepository = transactionRepository;
        this.walletBalanceService = walletBalanceService;
        this.clock = clock;
    }

    @GetMapping("/budgets")
    public List<Budget> budgets(HttpServletRequest request) {
        return budgetRepository.findByUserId(authenticatedUserId(request));
    }

    @PostMapping("/budgets")
    public Budget saveBudget(@RequestBody Budget budget, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        validateBudgetInput(budget, userId);

        Budget target = budgetRepository
                .findByUserIdAndCategoryIdAndPeriodType(userId, budget.getCategoryId(), budget.getPeriodType())
                .orElseGet(Budget::new);
        target.setUserId(userId);
        target.setCategoryId(budget.getCategoryId());
        target.setPeriodType(budget.getPeriodType());
        target.setLimitAmount(budget.getLimitAmount());
        return budgetRepository.save(target);
    }

    @PutMapping("/budgets/{id}")
    public Budget updateBudget(@PathVariable Long id, @RequestBody Budget payload, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        Budget existing = budgetRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Hạn mức không tồn tại."));
        if (!userId.equals(existing.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền sửa hạn mức này.");
        }
        validateBudgetInput(payload, userId);

        budgetRepository
                .findByUserIdAndCategoryIdAndPeriodType(userId, payload.getCategoryId(), payload.getPeriodType())
                .filter(conflict -> !Objects.equals(conflict.getId(), id))
                .ifPresent(conflict -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Danh mục này đã có hạn mức cho kỳ đã chọn.");
                });

        existing.setCategoryId(payload.getCategoryId());
        existing.setPeriodType(payload.getPeriodType());
        existing.setLimitAmount(payload.getLimitAmount());
        return budgetRepository.save(existing);
    }

    @DeleteMapping("/budgets/{id}")
    public void deleteBudget(@PathVariable Long id, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        Budget existing = budgetRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Hạn mức không tồn tại."));
        if (!userId.equals(existing.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xóa hạn mức này.");
        }
        budgetRepository.delete(existing);
    }

    @GetMapping("/jars")
    public List<SavingsJar> jars(HttpServletRequest request) {
        return jarRepository.findByUserId(authenticatedUserId(request));
    }

    @GetMapping("/jars/{id}/allocations")
    public List<Map<String, Object>> jarAllocations(@PathVariable Long id, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        SavingsJar existing = jarRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Hũ không tồn tại."));
        if (!userId.equals(existing.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xem hũ này.");
        }

        List<JarAllocation> allocations = allocationRepository.findByUserIdAndJarIdOrderByIdDesc(userId, id);
        Map<Long, Transaction> txMap = new HashMap<>();
        for (Transaction tx : transactionRepository.findByUserId(userId)) {
            if (tx.getId() != null) txMap.put(tx.getId(), tx);
        }

        return allocations.stream().map(a -> {
            Transaction tx = txMap.get(a.getTransactionId());
            Map<String, Object> row = new HashMap<>();
            row.put("id", a.getId());
            row.put("amount", a.getAmount());
            row.put("transactionId", a.getTransactionId());
            row.put("transactionDate", tx != null ? tx.getDate() : null);
            row.put("transactionNote", tx != null ? tx.getNote() : null);
            return row;
        }).toList();
    }

    @PostMapping("/jars")
    public SavingsJar createJar(@RequestBody SavingsJar jar, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        int percentage = validateJarInput(jar, userId, null);

        jar.setId(null);
        jar.setUserId(userId);
        jar.setName(jar.getName().trim());
        jar.setAllocationPercentage(percentage);
        // Hũ mới tạo luôn bắt đầu từ 0 đ; tiền chỉ vào hũ qua nạp thủ công hoặc tự trích thu nhập
        jar.setCurrentAmount(0.0);
        jar.setDeadline(jar.getDeadline() == null || jar.getDeadline().isBlank() ? null : jar.getDeadline().trim());
        return jarRepository.save(jar);
    }

    @PutMapping("/jars/{id}")
    public SavingsJar updateJar(@PathVariable Long id, @RequestBody SavingsJar payload, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        SavingsJar existing = jarRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Hũ không tồn tại."));
        if (!userId.equals(existing.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền sửa hũ này.");
        }
        int percentage = validateJarInput(payload, userId, id);

        existing.setName(payload.getName().trim());
        existing.setTargetAmount(payload.getTargetAmount());
        existing.setAllocationPercentage(percentage);
        existing.setDeadline(payload.getDeadline() == null || payload.getDeadline().isBlank() ? null : payload.getDeadline().trim());
        return jarRepository.save(existing);
    }

    @Transactional
    @DeleteMapping("/jars/{id}")
    public void deleteJar(@PathVariable Long id, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        SavingsJar existing = jarRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Hũ không tồn tại."));
        if (!userId.equals(existing.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xóa hũ này.");
        }

        // Xóa hũ sẽ giảm tổng tiền nằm trong các hũ -> WalletBalanceService tự động hoàn số dư đó về Khả dụng
        allocationRepository.deleteByJarId(id);
        jarRepository.delete(existing);
    }

    @Transactional
    @PostMapping("/jars/{id}/move")
    public SavingsJar moveJar(@PathVariable Long id, @RequestBody Map<String, Double> body, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        SavingsJar jar = jarRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Hũ không tồn tại."));
        if (!userId.equals(jar.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền sửa hũ này.");
        }

        Double requestedAmount = body.get("amount");
        if (requestedAmount == null || !Double.isFinite(requestedAmount) || requestedAmount == 0.0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số tiền không hợp lệ.");
        }

        double amount = requestedAmount;
        double jarBalance = jar.getCurrentAmount() == null ? 0.0 : jar.getCurrentAmount();
        double availableBalance = walletBalanceService.getAvailableBalance(userId);

        if (amount > 0) {
            if (amount > availableBalance) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Số tiền nạp vượt quá số dư khả dụng hiện tại.");
            }
            jar.setCurrentAmount(jarBalance + amount);
        } else {
            double withdrawal = Math.abs(amount);
            if (withdrawal > jarBalance) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số dư hũ không đủ.");
            }
            jar.setCurrentAmount(jarBalance - withdrawal);
        }

        return jarRepository.save(jar);
    }

    @PutMapping("/monthly-income")
    public MonthlyIncome setMonthlyIncome(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        String month = body.containsKey("month") ? String.valueOf(body.get("month")) : YearMonth.now(clock).toString();

        if (Boolean.TRUE.equals(body.get("reset"))) {
            return walletBalanceService.resetManualOffset(userId, month);
        }

        double desiredAmount;
        try {
            desiredAmount = Double.parseDouble(String.valueOf(body.getOrDefault("amount", 0)));
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số tiền không hợp lệ.");
        }
        if (!Double.isFinite(desiredAmount) || desiredAmount < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số dư khả dụng điều chỉnh không được âm.");
        }
        return walletBalanceService.adjustAvailableBalance(userId, desiredAmount, month);
    }

    @GetMapping("/monthly-income")
    public MonthlyIncome getMonthlyIncome(@RequestParam(required = false) String month, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        String selectedMonth = month == null || month.isBlank() ? YearMonth.now(clock).toString() : month;
        return walletBalanceService.buildBalanceResponse(userId, selectedMonth);
    }

    private void validateBudgetInput(Budget budget, Long userId) {
        if (budget == null || budget.getCategoryId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn danh mục.");
        }
        if (budget.getLimitAmount() == null || !Double.isFinite(budget.getLimitAmount()) || budget.getLimitAmount() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Hạn mức phải lớn hơn 0.");
        }
        if (budget.getPeriodType() == null || !VALID_PERIODS.contains(budget.getPeriodType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Kỳ hạn mức không hợp lệ.");
        }

        Category category = categoryRepository.findById(budget.getCategoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Danh mục không tồn tại."));
        if (!userId.equals(category.getUserId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Danh mục không tồn tại.");
        }
        if (!"expense".equals(category.getType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Chỉ có thể đặt hạn mức ngân sách cho danh mục Chi tiêu.");
        }
    }

    private int validateJarInput(SavingsJar jar, Long userId, Long excludeJarId) {
        if (jar == null || jar.getName() == null || jar.getName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập tên hũ.");
        }
        if (jar.getTargetAmount() == null || !Double.isFinite(jar.getTargetAmount()) || jar.getTargetAmount() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mục tiêu tích lũy phải lớn hơn 0.");
        }
        int percentage = jar.getAllocationPercentage() == null ? 0 : jar.getAllocationPercentage();
        if (percentage < 0 || percentage > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tỷ lệ tự động trích phải từ 0 đến 100%.");
        }
        int usedPercentage = jarRepository.findByUserId(userId).stream()
                .filter(existing -> !Objects.equals(existing.getId(), excludeJarId))
                .mapToInt(existing -> existing.getAllocationPercentage() == null ? 0 : existing.getAllocationPercentage())
                .sum();
        if (usedPercentage + percentage > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Tổng tỷ lệ tự động trích của các hũ không được vượt 100% (còn lại "
                            + Math.max(0, 100 - usedPercentage) + "%).");
        }
        return percentage;
    }

    private Long authenticatedUserId(HttpServletRequest request) {
        Object value = request.getAttribute("authenticatedUserId");
        if (value == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Chưa đăng nhập.");
        return (Long) value;
    }
}
