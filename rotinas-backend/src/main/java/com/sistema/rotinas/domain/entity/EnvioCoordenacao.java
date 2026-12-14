package com.sistema.rotinas.domain.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(
    name = "envios_coordenacao",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_envio_coordenacao_semana",
        columnNames = {"coordenacao_id", "data_inicio_semana"}
    )
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EnvioCoordenacao {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "coordenacao_id", nullable = false)
    private Coordenacao coordenacao;

    @Column(name = "data_inicio_semana", nullable = false)
    private LocalDate dataInicioSemana;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "enviado_por")
    private Usuario enviadoPor;

    @Builder.Default
    @Column(name = "data_envio", nullable = false)
    private LocalDateTime dataEnvio = LocalDateTime.now();

    @Builder.Default
    @Column(name = "total_enviadas_no_bloco", nullable = false)
    private Integer totalEnviadasNoBloco = 0;

    @Builder.Default
    @Column(name = "total_pendentes_no_bloco", nullable = false)
    private Integer totalPendentesNoBloco = 0;

    @Column(columnDefinition = "TEXT")
    private String observacao;
}
