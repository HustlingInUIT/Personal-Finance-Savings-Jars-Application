package com.finance.backend.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Nationalized;

@Entity
@Table(name = "transactions")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Transaction {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long categoryId;
    private Double amount;

    @Nationalized
    @Column(length = 20, columnDefinition = "nvarchar(20)")
    private String type;

    @Nationalized
    @Column(length = 20, columnDefinition = "nvarchar(20)")
    private String date;

    @Nationalized
    @Column(length = 300, columnDefinition = "nvarchar(300)")
    private String note;

    private Long userId;
}
