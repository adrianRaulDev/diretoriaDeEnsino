package com.sistema.rotinas.domain.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.time.LocalTime;

@Entity
@Table(name = "configuracoes_prazo")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConfiguracaoPrazo {

    @Id
    private Integer id;

    @Column(name = "dia_offset", nullable = false)
    private Integer diaOffset;

    @Column(name = "hora_limite", nullable = false)
    private LocalTime horaLimite;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "atualizado_por")
    private Usuario atualizadoPor;

    @Column(name = "atualizado_em")
    private LocalDateTime atualizadoEm;
}
