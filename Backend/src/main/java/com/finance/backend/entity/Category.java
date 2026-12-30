package com.finance.backend.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Nationalized;

@Entity
@Table(name = "categories")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Category {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Nationalized
    @Column(length = 100, columnDefinition = "nvarchar(100)")
    private String name;

    @Nationalized
    @Column(length = 20, columnDefinition = "nvarchar(20)")
    private String icon;

    @Nationalized
    @Column(length = 20, columnDefinition = "nvarchar(20)")
    private String type;

    private Long userId;
}
