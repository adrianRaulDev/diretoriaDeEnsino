package com.sistema.rotinas.domain.entity;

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

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private StatusRotina status;

    @Column(name = "justificativa_atraso", columnDefinition = "TEXT")
    private String justificativaAtraso;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "liberado_por")
    private Usuario liberadoPor;

    @Column(name = "data_liberacao")
    private LocalDateTime dataLiberacao;

    @Column(name = "data_envio")
    private LocalDateTime dataEnvio;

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
