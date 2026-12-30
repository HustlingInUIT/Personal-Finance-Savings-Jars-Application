package com.finance.backend.repository;

import com.finance.backend.entity.SavingsJar;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SavingsJarRepository extends JpaRepository<SavingsJar, Long> {
    List<SavingsJar> findByUserId(Long userId);
    void deleteByUserId(Long userId);
}
