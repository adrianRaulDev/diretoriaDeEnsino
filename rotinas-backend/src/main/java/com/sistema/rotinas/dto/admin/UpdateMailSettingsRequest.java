package com.sistema.rotinas.dto.admin;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record UpdateMailSettingsRequest(
    @NotNull Boolean ativo,
    String host,
    @NotNull @Min(1) @Max(65535) Integer porta,
    String usuario,
    String senha,
    String remetenteEmail,
    @NotBlank String remetenteNome,
    @NotNull Boolean usarTls,
    @NotNull Boolean usarSsl,
    String appUrl
) {}
