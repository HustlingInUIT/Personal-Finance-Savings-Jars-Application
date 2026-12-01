package com.finance.backend.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "categories")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Category {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(columnDefinition = "nvarchar(100)")
    private String name;     // Tên danh mục (Ăn uống, Lương...)

    @Column(columnDefinition = "nvarchar(20)")
    private String icon;     // Emoji icon (🍜, 💰...)

    @Column(columnDefinition = "nvarchar(20)")
    private String type;     // 'expense' hoặc 'income'

    private Long userId;
}