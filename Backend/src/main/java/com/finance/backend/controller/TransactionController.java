package com.finance.backend.controller;

import com.finance.backend.entity.Transaction;
import com.finance.backend.repository.TransactionRepository;
import com.finance.backend.service.TransactionService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/transactions")
public class TransactionController {
    private final TransactionRepository repository;
    private final TransactionService transactionService;

    public TransactionController(TransactionRepository repository, TransactionService transactionService) {
        this.repository = repository;
        this.transactionService = transactionService;
    }

    @GetMapping
    public List<Transaction> getAllTransactions(HttpServletRequest request) {
        return repository.findByUserId(authenticatedUserId(request));
    }

    @PostMapping
    public Transaction createTransaction(@RequestBody Transaction transaction, HttpServletRequest request) {
        return transactionService.create(transaction, authenticatedUserId(request));
    }

    @PutMapping("/{id}")
    public Transaction updateTransaction(@PathVariable Long id, @RequestBody Transaction transaction, HttpServletRequest request) {
        return transactionService.update(id, transaction, authenticatedUserId(request));
    }

    @DeleteMapping("/{id}")
    public void deleteTransaction(@PathVariable Long id, HttpServletRequest request) {
        transactionService.delete(id, authenticatedUserId(request));
    }

    private Long authenticatedUserId(HttpServletRequest request) {
        Object value = request.getAttribute("authenticatedUserId");
        if (value == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Chưa đăng nhập.");
        return (Long) value;
    }
}
