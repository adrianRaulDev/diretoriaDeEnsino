package com.sistema.rotinas.domain.entity;

import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

@Entity
@Table(name = "escolas")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Escola {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 180)
    private String nome;

    @Column(length = 255)
    private String endereco;

    @Builder.Default
    @Column(nullable = false)
    private Boolean ativa = true;
}
