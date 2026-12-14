package com.sistema.rotinas.domain.entity;

import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;
import com.sistema.rotinas.domain.enums.StatusSolicitacao;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "solicitacoes_acesso")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SolicitacaoAcesso {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 150)
    private String nome;

    @Column(nullable = false, length = 150)
    private String email;

    @Column(name = "senha_hash", nullable = false)
    private String senhaHash;

    @Enumerated(EnumType.STRING)
    @Column(name = "perfil_solicitado", nullable = false, length = 30)
    private Perfil perfilSolicitado;

    @Enumerated(EnumType.STRING)
    @Column(name = "funcao_solicitada", length = 30)
    private Funcao funcaoSolicitada;

    @Column(name = "divisao_solicitada", length = 80)
    private String divisaoSolicitada;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "coordenacao_solicitada_id")
    private Coordenacao coordenacaoSolicitada;

    @Column(columnDefinition = "TEXT")
    private String observacao;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private StatusSolicitacao status;

    @Column(name = "motivo_recusa", columnDefinition = "TEXT")
    private String motivoRecusa;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "analisado_por")
    private Usuario analisadoPor;

    @Builder.Default
    @Column(name = "criado_em", updatable = false)
    private LocalDateTime criadoEm = LocalDateTime.now();

    @Column(name = "analisado_em")
    private LocalDateTime analisadoEm;
}
