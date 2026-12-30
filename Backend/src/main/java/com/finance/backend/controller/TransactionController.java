package com.finance.backend.controller;

import com.finance.backend.entity.Transaction;
import com.finance.backend.repository.TransactionRepository;
import com.finance.backend.service.TransactionService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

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
    public ResponseEntity<?> getAllTransactions(
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            HttpServletRequest request
    ) {
        Long userId = authenticatedUserId(request);
        if (page == null && size == null) {
            return ResponseEntity.ok(repository.findByUserId(userId));
        }
        int safePage = Math.max(0, page == null ? 0 : page);
        int safeSize = Math.min(200, Math.max(1, size == null ? 20 : size));
        PageRequest pageable = PageRequest.of(
                safePage,
                safeSize,
                Sort.by(Sort.Order.desc("date"), Sort.Order.desc("id"))
        );
        Page<Transaction> result = repository.findByUserId(userId, pageable);
        return ResponseEntity.ok(Map.of(
                "items", result.getContent(),
                "page", result.getNumber(),
                "size", result.getSize(),
                "totalElements", result.getTotalElements(),
                "totalPages", result.getTotalPages()
        ));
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
