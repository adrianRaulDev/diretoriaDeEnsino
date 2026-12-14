package com.sistema.rotinas.domain.entity;

import com.sistema.rotinas.domain.enums.StatusEdicao;
import com.sistema.rotinas.domain.enums.StatusRotina;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(
    name = "rotinas_semanais",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_usuario_semana",
        columnNames = {"usuario_id", "data_inicio_semana"}
    )
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RotinaSemanal {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    @Column(name = "data_inicio_semana", nullable = false)
    private LocalDate dataInicioSemana;

    @Column(name = "prazo_limite", nullable = false)
    private LocalDateTime prazoLimite;

    @Column(name = "prazo_interno_limite")
    private LocalDateTime prazoInternoLimite;

    @Builder.Default
    @Column(name = "atraso_prazo_interno", nullable = false)
    private Boolean atrasoPrazoInterno = false;

    @Column(name = "data_envio_coordenacao")
    private LocalDateTime dataEnvioCoordenacao;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private StatusRotina status;

    @Column(name = "justificativa_atraso", columnDefinition = "TEXT")
    private String justificativaAtraso;

    @Column(name = "justificativa_pdf_nome", length = 255)
    private String justificativaPdfNome;

    @Column(name = "justificativa_pdf_tamanho")
    private Long justificativaPdfTamanho;

    @Basic(fetch = FetchType.LAZY)
    @Column(name = "justificativa_pdf_dados", columnDefinition = "BYTEA")
    private byte[] justificativaPdfDados;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "liberado_por")
    private Usuario liberadoPor;

    @Column(name = "data_liberacao")
    private LocalDateTime dataLiberacao;

    @Column(name = "data_envio")
    private LocalDateTime dataEnvio;

    @Builder.Default
    @Column(name = "editada", nullable = false)
    private Boolean editada = false;

    @Builder.Default
    @Column(name = "versao_atual", nullable = false)
    private Integer versaoAtual = 1;

    @Column(name = "ultima_edicao_em")
    private LocalDateTime ultimaEdicaoEm;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "status_edicao", nullable = false, length = 30)
    private StatusEdicao statusEdicao = StatusEdicao.NENHUMA;

    @Column(name = "motivo_solicitacao_edicao", columnDefinition = "TEXT")
    private String motivoSolicitacaoEdicao;

    @Column(name = "motivo_recusa_edicao", columnDefinition = "TEXT")
    private String motivoRecusaEdicao;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "edicao_analisada_por")
    private Usuario edicaoAnalisadaPor;

    @Column(name = "edicao_analisada_em")
    private LocalDateTime edicaoAnalisadaEm;

    @Builder.Default
    @OneToMany(mappedBy = "rotina", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ItemRota> itens = new ArrayList<>();

    public void adicionarItens(List<ItemRota> novosItens) {
        novosItens.forEach(item -> {
            item.setRotina(this);
            this.itens.add(item);
        });
    }
}
