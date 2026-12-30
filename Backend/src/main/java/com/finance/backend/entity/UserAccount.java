package com.finance.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.Nationalized;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;

@Entity
@Table(name = "user_accounts")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserAccount {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, unique = true, length = 50)
    private String username;

    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false)
    private String passwordHash;

    @Nationalized
    @Column(nullable = false, length = 100, columnDefinition = "nvarchar(100)")
    private String fullName;

    @Column(nullable = false)
    private LocalDate birthDate;

    @Column(length = 150)
    private String email;

    @Column(length = 20)
    private String phone;

    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 100)
    private String pincodeHash;

    // Tăng giá trị này mỗi khi đổi/khôi phục mật khẩu để vô hiệu hóa toàn bộ token cũ
    private Integer tokenVersion = 0;
}
