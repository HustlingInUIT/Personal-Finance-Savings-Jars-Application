package com.finance.backend.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Nationalized;

@Entity
@Table(name = "savings_jars")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class SavingsJar {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Nationalized
    @Column(length = 200, columnDefinition = "nvarchar(200)")
    private String name;

    private Double targetAmount;
    private Double currentAmount;
    private Integer allocationPercentage;

    @Nationalized
    @Column(length = 20, columnDefinition = "nvarchar(20)")
    private String deadline;

    private Long userId;
}
