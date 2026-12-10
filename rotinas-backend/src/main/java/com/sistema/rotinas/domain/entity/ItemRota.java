package com.sistema.rotinas.domain.entity;

import com.sistema.rotinas.domain.enums.*;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(
    name = "itens_rota",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_rotina_dia_turno",
        columnNames = {"rotina_id", "dia_semana", "turno"}
    )
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ItemRota {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "rotina_id", nullable = false)
    private RotinaSemanal rotina;

    @Enumerated(EnumType.STRING)
    @Column(name = "dia_semana", nullable = false, length = 15)
    private DiaSemana diaSemana;

    @Column(name = "data_atividade", nullable = false)
    private LocalDate dataAtividade;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private Turno turno;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private TipoAcao acao;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "escola_id")
    private Escola escola;

    @Column(name = "local_descricao", nullable = false, length = 200)
    private String localDescricao;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Deslocamento deslocamento;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String descricao;
}
