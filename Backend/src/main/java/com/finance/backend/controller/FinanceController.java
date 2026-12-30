package com.finance.backend.controller;

import com.finance.backend.entity.Budget;
import com.finance.backend.entity.MonthlyIncome;
import com.finance.backend.entity.SavingsJar;
import com.finance.backend.repository.BudgetRepository;
import com.finance.backend.repository.JarAllocationRepository;
import com.finance.backend.repository.MonthlyIncomeRepository;
import com.finance.backend.repository.SavingsJarRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

@RestController
@RequestMapping("/api/finance")
public class FinanceController {
    private static final Set<String> VALID_PERIODS = Set.of("daily", "monthly");

    private final BudgetRepository budgetRepository;
    private final SavingsJarRepository jarRepository;
    private final MonthlyIncomeRepository incomeRepository;
    private final JarAllocationRepository allocationRepository;
    private final Clock clock;

    public FinanceController(BudgetRepository budgetRepository, SavingsJarRepository jarRepository,
                             MonthlyIncomeRepository incomeRepository, JarAllocationRepository allocationRepository,
                             Clock clock) {
        this.budgetRepository = budgetRepository;
        this.jarRepository = jarRepository;
        this.incomeRepository = incomeRepository;
        this.allocationRepository = allocationRepository;
        this.clock = clock;
    }

    @GetMapping("/budgets")
    public List<Budget> budgets(HttpServletRequest request) {
        return budgetRepository.findByUserId(authenticatedUserId(request));
    }

    @PostMapping("/budgets")
    public Budget saveBudget(@RequestBody Budget budget, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        validateBudgetInput(budget);

        // Nếu đã có hạn mức cùng danh mục + kỳ thì cập nhật thay vì tạo bản ghi trùng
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
        validateBudgetInput(payload);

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

    @PostMapping("/jars")
    public SavingsJar createJar(@RequestBody SavingsJar jar, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        int percentage = validateJarInput(jar, userId, null);

        jar.setId(null);
        jar.setUserId(userId);
        jar.setName(jar.getName().trim());
        jar.setAllocationPercentage(percentage);
        jar.setCurrentAmount(jar.getCurrentAmount() == null ? 0.0 : jar.getCurrentAmount());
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

        double balance = existing.getCurrentAmount() == null ? 0.0 : existing.getCurrentAmount();
        if (balance > 0) {
            String month = YearMonth.now(clock).toString();
            MonthlyIncome income = findOrCreateIncome(userId, month);
            double currentIncome = income.getAmount() == null ? 0.0 : income.getAmount();
            income.setAmount(currentIncome + balance);
            incomeRepository.save(income);
        }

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
        String month = YearMonth.now(clock).toString();
        MonthlyIncome income = findOrCreateIncome(userId, month);
        double availableIncome = income.getAmount() == null ? 0.0 : income.getAmount();

        if (amount > 0) {
            if (amount > availableIncome) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số tiền nạp vượt quá thu nhập khả dụng của tháng.");
            }
            income.setAmount(availableIncome - amount);
            jar.setCurrentAmount(jarBalance + amount);
        } else {
            double withdrawal = Math.abs(amount);
            if (withdrawal > jarBalance) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số dư hũ không đủ.");
            }
            jar.setCurrentAmount(jarBalance - withdrawal);
            income.setAmount(availableIncome + withdrawal);
        }

        incomeRepository.save(income);
        return jarRepository.save(jar);
    }

    @PutMapping("/monthly-income")
    public MonthlyIncome setMonthlyIncome(@RequestBody Map<String, Object> body, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        String month = body.containsKey("month") ? String.valueOf(body.get("month")) : YearMonth.now(clock).toString();
        double amount;
        try {
            amount = Double.parseDouble(String.valueOf(body.getOrDefault("amount", 0)));
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số tiền không hợp lệ.");
        }
        if (!Double.isFinite(amount) || amount < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thu nhập khả dụng không được âm.");
        }
        MonthlyIncome income = incomeRepository.findByUserIdAndMonth(userId, month).orElseGet(MonthlyIncome::new);
        income.setUserId(userId);
        income.setMonth(month);
        income.setAmount(amount);
        return incomeRepository.save(income);
    }

    @GetMapping("/monthly-income")
    public MonthlyIncome getMonthlyIncome(@RequestParam(required = false) String month, HttpServletRequest request) {
        Long userId = authenticatedUserId(request);
        String selectedMonth = month == null || month.isBlank() ? YearMonth.now(clock).toString() : month;
        return incomeRepository.findByUserIdAndMonth(userId, selectedMonth).orElseGet(MonthlyIncome::new);
    }

    private void validateBudgetInput(Budget budget) {
        if (budget == null || budget.getCategoryId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn danh mục.");
        }
        if (budget.getLimitAmount() == null || !Double.isFinite(budget.getLimitAmount()) || budget.getLimitAmount() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Hạn mức phải lớn hơn 0.");
        }
        if (budget.getPeriodType() == null || !VALID_PERIODS.contains(budget.getPeriodType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Kỳ hạn mức không hợp lệ.");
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

    private MonthlyIncome findOrCreateIncome(Long userId, String month) {
        return incomeRepository.findByUserIdAndMonth(userId, month).orElseGet(() -> {
            MonthlyIncome created = new MonthlyIncome();
            created.setUserId(userId);
            created.setMonth(month);
            created.setAmount(0.0);
            return created;
        });
    }

    private Long authenticatedUserId(HttpServletRequest request) {
        Object value = request.getAttribute("authenticatedUserId");
        if (value == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Chưa đăng nhập.");
        return (Long) value;
    }
}
