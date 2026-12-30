package com.finance.backend.repository;

import com.finance.backend.entity.JarAllocation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface JarAllocationRepository extends JpaRepository<JarAllocation, Long> {
    List<JarAllocation> findByTransactionId(Long transactionId);
    void deleteByJarId(Long jarId);
    void deleteByUserId(Long userId);
}
