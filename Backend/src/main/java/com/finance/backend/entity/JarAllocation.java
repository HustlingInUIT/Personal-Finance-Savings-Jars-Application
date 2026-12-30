package com.finance.backend.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Lịch sử tự động trích tiền từ một giao dịch thu nhập vào một hũ.
 * Dùng để hoàn tác chính xác khi giao dịch thu nhập bị xóa.
 */
@Entity
@Table(name = "jar_allocations", indexes = @Index(name = "idx_jar_allocations_transaction", columnList = "transactionId"))
@Data
@NoArgsConstructor
@AllArgsConstructor
public class JarAllocation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long userId;
    private Long transactionId;
    private Long jarId;
    private Double amount;
}
