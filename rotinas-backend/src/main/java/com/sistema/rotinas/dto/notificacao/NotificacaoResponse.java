package com.sistema.rotinas.dto.notificacao;

import com.sistema.rotinas.domain.enums.TipoNotificacao;

import java.time.LocalDateTime;
import java.util.UUID;

public record NotificacaoResponse(
    UUID id,
    UUID rotinaId,
    UUID recuperacaoSenhaId,
    TipoNotificacao tipo,
    String mensagem,
    Boolean lida,
    LocalDateTime criadoEm
) {}
