package com.finance.backend.controller;

import com.finance.backend.entity.Budget;
import com.finance.backend.entity.MonthlyIncome;
import com.finance.backend.entity.SavingsJar;
import com.finance.backend.repository.BudgetRepository;
import com.finance.backend.repository.MonthlyIncomeRepository;
import com.finance.backend.repository.SavingsJarRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/finance")
public class FinanceController {
    private final BudgetRepository budgetRepository;
    private final SavingsJarRepository jarRepository;
    private final MonthlyIncomeRepository incomeRepository;
    private final Clock clock;

    public FinanceController(BudgetRepository budgetRepository, SavingsJarRepository jarRepository,
                             MonthlyIncomeRepository incomeRepository, Clock clock) {
        this.budgetRepository = budgetRepository;
        this.jarRepository = jarRepository;
        this.incomeRepository = incomeRepository;
        this.clock = clock;
    }

    @GetMapping("/budgets")
    public List<Budget> budgets(HttpServletRequest request) {
        return budgetRepository.findByUserId(authenticatedUserId(request));
    }

    @PostMapping("/budgets")
    public Budget saveBudget(@RequestBody Budget budget, HttpServletRequest request) {
        budget.setId(null);
        budget.setUserId(authenticatedUserId(request));
        return budgetRepository.save(budget);
    }

    @GetMapping("/jars")
    public List<SavingsJar> jars(HttpServletRequest request) {
        return jarRepository.findByUserId(authenticatedUserId(request));
    }

    @PostMapping("/jars")
    public SavingsJar createJar(@RequestBody SavingsJar jar, HttpServletRequest request) {
        jar.setId(null);
        jar.setUserId(authenticatedUserId(request));
        jar.setCurrentAmount(jar.getCurrentAmount() == null ? 0.0 : jar.getCurrentAmount());
        return jarRepository.save(jar);
    }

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
        MonthlyIncome income = incomeRepository.findByUserIdAndMonth(userId, month).orElseGet(() -> {
            MonthlyIncome created = new MonthlyIncome();
            created.setUserId(userId);
            created.setMonth(month);
            created.setAmount(0.0);
            return created;
        });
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
        double amount = Double.parseDouble(String.valueOf(body.getOrDefault("amount", 0)));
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

    private Long authenticatedUserId(HttpServletRequest request) {
        Object value = request.getAttribute("authenticatedUserId");
        if (value == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Chưa đăng nhập.");
        return (Long) value;
    }
}
