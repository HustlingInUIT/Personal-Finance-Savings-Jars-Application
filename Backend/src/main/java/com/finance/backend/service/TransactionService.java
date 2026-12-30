package com.finance.backend.service;

import com.finance.backend.entity.Category;
import com.finance.backend.entity.JarAllocation;
import com.finance.backend.entity.SavingsJar;
import com.finance.backend.entity.Transaction;
import com.finance.backend.repository.CategoryRepository;
import com.finance.backend.repository.JarAllocationRepository;
import com.finance.backend.repository.SavingsJarRepository;
import com.finance.backend.repository.TransactionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * Nghiệp vụ giao dịch:
 * - Giao dịch THU NHẬP tự động trích allocationPercentage% vào từng hũ (không vượt mục tiêu hũ),
 *   phần còn lại tự động nằm trong Số dư khả dụng (tính qua WalletBalanceService).
 * - Giao dịch CHI TIÊU tự động trừ trực tiếp vào Số dư khả dụng và Tổng tiền.
 * - Sửa / Xóa giao dịch tự động hoàn tác các khoản trích hũ (nếu là thu nhập) và cập nhật lại số dư chuẩn xác.
 */
@Service
public class TransactionService {
    private static final Set<String> VALID_TYPES = Set.of("expense", "income");

    private final TransactionRepository transactionRepository;
    private final CategoryRepository categoryRepository;
    private final SavingsJarRepository jarRepository;
    private final JarAllocationRepository allocationRepository;
    private final Clock clock;

    public TransactionService(TransactionRepository transactionRepository, CategoryRepository categoryRepository,
                              SavingsJarRepository jarRepository, JarAllocationRepository allocationRepository,
                              Clock clock) {
        this.transactionRepository = transactionRepository;
        this.categoryRepository = categoryRepository;
        this.jarRepository = jarRepository;
        this.allocationRepository = allocationRepository;
        this.clock = clock;
    }

    @Transactional
    public Transaction create(Transaction input, Long userId) {
        validate(input, userId);
        input.setId(null);
        input.setUserId(userId);
        Transaction saved = transactionRepository.save(input);
        if ("income".equals(saved.getType())) {
            allocateToJars(saved);
        }
        return saved;
    }

    @Transactional
    public Transaction update(Long id, Transaction input, Long userId) {
        Transaction existing = transactionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Giao dịch không tồn tại."));
        if (!userId.equals(existing.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền sửa giao dịch này.");
        }
        validate(input, userId);

        if ("income".equals(existing.getType())) {
            revertJarAllocations(existing);
        }

        existing.setCategoryId(input.getCategoryId());
        existing.setAmount(input.getAmount());
        existing.setType(input.getType());
        existing.setDate(input.getDate());
        existing.setNote(input.getNote());
        Transaction saved = transactionRepository.save(existing);

        if ("income".equals(saved.getType())) {
            allocateToJars(saved);
        }
        return saved;
    }

    @Transactional
    public void delete(Long id, Long userId) {
        Transaction transaction = transactionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Giao dịch không tồn tại."));
        if (!userId.equals(transaction.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xóa giao dịch này.");
        }
        if ("income".equals(transaction.getType())) {
            revertJarAllocations(transaction);
        }
        transactionRepository.delete(transaction);
    }

    private void allocateToJars(Transaction transaction) {
        Long userId = transaction.getUserId();
        double amount = transaction.getAmount();
        double allocatedTotal = 0;

        List<SavingsJar> jars = jarRepository.findByUserId(userId).stream()
                .sorted(Comparator.comparing(SavingsJar::getId))
                .toList();
        for (SavingsJar jar : jars) {
            Integer percentage = jar.getAllocationPercentage();
            if (percentage == null || percentage <= 0) continue;

            double share = Math.min(Math.floor(amount * percentage / 100.0), amount - allocatedTotal);
            double current = valueOf(jar.getCurrentAmount());
            Double target = jar.getTargetAmount();
            if (target != null && target > 0) {
                share = Math.min(share, Math.max(0, target - current));
            }
            if (share <= 0) continue;

            jar.setCurrentAmount(current + share);
            jarRepository.save(jar);
            allocationRepository.save(new JarAllocation(null, userId, transaction.getId(), jar.getId(), share));
            allocatedTotal += share;
        }
    }

    private void revertJarAllocations(Transaction transaction) {
        List<JarAllocation> allocations = allocationRepository.findByTransactionId(transaction.getId());
        for (JarAllocation allocation : allocations) {
            Optional<SavingsJar> jarOptional = jarRepository.findById(allocation.getJarId());
            if (jarOptional.isEmpty()) continue;
            SavingsJar jar = jarOptional.get();
            double current = valueOf(jar.getCurrentAmount());
            double back = Math.min(valueOf(allocation.getAmount()), current);
            jar.setCurrentAmount(current - back);
            jarRepository.save(jar);
        }
        allocationRepository.deleteAll(allocations);
    }

    private void validate(Transaction input, Long userId) {
        if (input == null) throw badRequest("Thông tin giao dịch không hợp lệ.");
        if (input.getType() == null || !VALID_TYPES.contains(input.getType())) {
            throw badRequest("Loại giao dịch không hợp lệ.");
        }
        if (input.getAmount() == null || !Double.isFinite(input.getAmount()) || input.getAmount() <= 0) {
            throw badRequest("Số tiền phải lớn hơn 0.");
        }
        if (input.getDate() == null) throw badRequest("Vui lòng chọn ngày giao dịch.");
        LocalDate parsedDate;
        try {
            parsedDate = LocalDate.parse(input.getDate());
        } catch (DateTimeParseException ex) {
            throw badRequest("Ngày giao dịch không hợp lệ (YYYY-MM-DD).");
        }
        if (parsedDate.isAfter(LocalDate.now(clock))) {
            throw badRequest("Ngày giao dịch không được vượt quá ngày hôm nay (" + LocalDate.now(clock) + ").");
        }
        if (input.getCategoryId() == null) throw badRequest("Vui lòng chọn danh mục.");

        Category category = categoryRepository.findById(input.getCategoryId())
                .orElseThrow(() -> badRequest("Danh mục không tồn tại."));
        if (!userId.equals(category.getUserId())) throw badRequest("Danh mục không tồn tại.");
        if (category.getType() != null && !category.getType().equals(input.getType())) {
            throw badRequest("Danh mục không khớp với loại giao dịch.");
        }
    }

    private static double valueOf(Double value) {
        return value == null ? 0.0 : value;
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
