package com.finance.backend.service;

import com.finance.backend.entity.MonthlyIncome;
import com.finance.backend.entity.SavingsJar;
import com.finance.backend.entity.Transaction;
import com.finance.backend.repository.MonthlyIncomeRepository;
import com.finance.backend.repository.SavingsJarRepository;
import com.finance.backend.repository.TransactionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Tính toán Số dư khả dụng (ví chưa phân bổ vào hũ) từ nguồn dữ liệu gốc:
 *   Số dư khả dụng = Tổng Thu nhập - Tổng Chi tiêu - Tổng Số dư các Hũ + Phần bù điều chỉnh thủ công
 * Nhờ vậy mọi thao tác Thu, Chi, Nạp/Rút/Xóa hũ hoặc chuyển tháng đều luôn khớp 100% với Tổng tiền.
 */
@Service
public class WalletBalanceService {
    public static final String OFFSET_KEY = "WALLET_OFFSET";

    private final TransactionRepository transactionRepository;
    private final SavingsJarRepository jarRepository;
    private final MonthlyIncomeRepository incomeRepository;

    public WalletBalanceService(TransactionRepository transactionRepository,
                                SavingsJarRepository jarRepository,
                                MonthlyIncomeRepository incomeRepository) {
        this.transactionRepository = transactionRepository;
        this.jarRepository = jarRepository;
        this.incomeRepository = incomeRepository;
    }

    public double computeNaturalAvailableBalance(Long userId) {
        List<Transaction> transactions = transactionRepository.findByUserId(userId);
        double totalIncome = 0.0;
        double totalExpense = 0.0;
        for (Transaction tx : transactions) {
            double amt = tx.getAmount() == null ? 0.0 : tx.getAmount();
            if ("income".equals(tx.getType())) {
                totalIncome += amt;
            } else if ("expense".equals(tx.getType())) {
                totalExpense += amt;
            }
        }

        double totalInJars = jarRepository.findByUserId(userId).stream()
                .mapToDouble(jar -> jar.getCurrentAmount() == null ? 0.0 : jar.getCurrentAmount())
                .sum();

        return totalIncome - totalExpense - totalInJars;
    }

    public double getManualOffset(Long userId) {
        return incomeRepository.findByUserIdAndMonth(userId, OFFSET_KEY)
                .map(record -> record.getAmount() == null ? 0.0 : record.getAmount())
                .orElse(0.0);
    }

    public double getAvailableBalance(Long userId) {
        return computeNaturalAvailableBalance(userId) + getManualOffset(userId);
    }

    public MonthlyIncome buildBalanceResponse(Long userId, String monthLabel) {
        MonthlyIncome view = new MonthlyIncome();
        view.setUserId(userId);
        view.setMonth(monthLabel);
        view.setAmount(getAvailableBalance(userId));
        return view;
    }

    @Transactional
    public MonthlyIncome adjustAvailableBalance(Long userId, double desiredAvailable, String monthLabel) {
        double natural = computeNaturalAvailableBalance(userId);
        double newOffset = desiredAvailable - natural;

        MonthlyIncome offsetRecord = incomeRepository.findByUserIdAndMonth(userId, OFFSET_KEY)
                .orElseGet(MonthlyIncome::new);
        offsetRecord.setUserId(userId);
        offsetRecord.setMonth(OFFSET_KEY);
        offsetRecord.setAmount(newOffset);
        incomeRepository.save(offsetRecord);

        MonthlyIncome view = new MonthlyIncome();
        view.setId(offsetRecord.getId());
        view.setUserId(userId);
        view.setMonth(monthLabel);
        view.setAmount(desiredAvailable);
        return view;
    }

    @Transactional
    public MonthlyIncome resetManualOffset(Long userId, String monthLabel) {
        incomeRepository.findByUserIdAndMonth(userId, OFFSET_KEY)
                .ifPresent(incomeRepository::delete);
        return buildBalanceResponse(userId, monthLabel);
    }
}
