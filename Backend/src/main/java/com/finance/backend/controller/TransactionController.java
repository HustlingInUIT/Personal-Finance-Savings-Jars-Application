package com.finance.backend.controller;

import com.finance.backend.entity.Transaction;
import com.finance.backend.repository.TransactionRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/transactions")
public class TransactionController {
    private final TransactionRepository repository;

    public TransactionController(TransactionRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<Transaction> getAllTransactions(HttpServletRequest request) {
        return repository.findByUserId(authenticatedUserId(request));
    }

    @PostMapping
    public Transaction createTransaction(@RequestBody Transaction transaction, HttpServletRequest request) {
        if (transaction.getCategoryId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn danh mục.");
        }
        transaction.setId(null);
        transaction.setUserId(authenticatedUserId(request));
        return repository.save(transaction);
    }

    @DeleteMapping("/{id}")
    public void deleteTransaction(@PathVariable Long id, HttpServletRequest request) {
        Transaction transaction = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Giao dịch không tồn tại."));
        if (!authenticatedUserId(request).equals(transaction.getUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền xóa giao dịch này.");
        }
        repository.delete(transaction);
    }

    private Long authenticatedUserId(HttpServletRequest request) {
        Object value = request.getAttribute("authenticatedUserId");
        if (value == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Chưa đăng nhập.");
        return (Long) value;
    }
}