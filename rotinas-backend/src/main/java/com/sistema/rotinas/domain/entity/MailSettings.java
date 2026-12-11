package com.sistema.rotinas.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "configuracoes_email")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MailSettings {

    @Id
    private Integer id;

    @Builder.Default
    @Column(nullable = false)
    private Boolean ativo = false;

    @Column(length = 180)
    private String host;

    @Builder.Default
    @Column(nullable = false)
    private Integer porta = 587;

    @Column(length = 180)
    private String usuario;

    @Column(length = 255)
    private String senha;

    @Column(name = "remetente_email", length = 180)
    private String remetenteEmail;

    @Builder.Default
    @Column(name = "remetente_nome", nullable = false, length = 120)
    private String remetenteNome = "Sistema de Rotinas";

    @Builder.Default
    @Column(name = "usar_tls", nullable = false)
    private Boolean usarTls = true;

    @Builder.Default
    @Column(name = "usar_ssl", nullable = false)
    private Boolean usarSsl = false;

    @Column(name = "app_url", length = 255)
    private String appUrl;

    @Column(name = "atualizado_em")
    private LocalDateTime atualizadoEm;
}
