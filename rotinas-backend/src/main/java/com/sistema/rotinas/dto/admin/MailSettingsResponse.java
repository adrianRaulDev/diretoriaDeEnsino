package com.sistema.rotinas.dto.admin;

import java.time.LocalDateTime;

public record MailSettingsResponse(
    Boolean ativo,
    String host,
    Integer porta,
    String usuario,
    Boolean senhaConfigurada,
    String remetenteEmail,
    String remetenteNome,
    Boolean usarTls,
    Boolean usarSsl,
    String appUrl,
    LocalDateTime atualizadoEm
) {}
