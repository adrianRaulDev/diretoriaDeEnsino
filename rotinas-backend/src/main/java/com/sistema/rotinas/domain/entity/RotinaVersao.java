package com.sistema.rotinas.domain.entity;

import com.sistema.rotinas.domain.enums.StatusRotina;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(
    name = "rotina_versoes",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_rotina_versao",
        columnNames = {"rotina_id", "numero_versao"}
    )
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RotinaVersao {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "rotina_id", nullable = false)
    private RotinaSemanal rotina;

    @Column(name = "numero_versao", nullable = false)
    private Integer numeroVersao;

    @Enumerated(EnumType.STRING)
    @Column(name = "status_no_momento", nullable = false, length = 30)
    private StatusRotina statusNoMomento;

    @Column(name = "motivo_edicao", columnDefinition = "TEXT")
    private String motivoEdicao;

    @Column(name = "alterado_por_nome", length = 150)
    private String alteradoPorNome;

    @Column(name = "aprovado_por_nome", length = 150)
    private String aprovadoPorNome;

    @Column(name = "itens_json", nullable = false, columnDefinition = "TEXT")
    private String itensJson;

    @Column(name = "alteracoes_json", nullable = false, columnDefinition = "TEXT")
    private String alteracoesJson;

    @Builder.Default
    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm = LocalDateTime.now();
}
