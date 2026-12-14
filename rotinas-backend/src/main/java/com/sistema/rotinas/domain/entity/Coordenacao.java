package com.sistema.rotinas.domain.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

@Entity
@Table(name = "coordenacoes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Coordenacao {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true, length = 120)
    private String nome;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "coordenador_id")
    private Usuario coordenador;

    @Builder.Default
    @Column(name = "prazo_interno_dia_offset", nullable = false)
    private Integer prazoInternoDiaOffset = -1;

    @Builder.Default
    @Column(name = "prazo_interno_hora", nullable = false)
    private LocalTime prazoInternoHora = LocalTime.of(18, 0);

    @Builder.Default
    @Column(nullable = false)
    private Boolean ativa = true;

    @Builder.Default
    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm = LocalDateTime.now();

    public LocalDateTime calcularPrazoInterno(LocalDate segundaFeira) {
        int offset = prazoInternoDiaOffset != null ? prazoInternoDiaOffset : -1;
        LocalTime hora = prazoInternoHora != null ? prazoInternoHora : LocalTime.of(18, 0);
        return segundaFeira.plusDays(offset).atTime(hora);
    }
}
