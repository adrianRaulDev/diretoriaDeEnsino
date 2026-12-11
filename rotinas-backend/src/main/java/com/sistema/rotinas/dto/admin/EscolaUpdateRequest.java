package com.sistema.rotinas.dto.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record EscolaUpdateRequest(
    @NotBlank String nome,
    String endereco,
    @NotNull Boolean ativa
) {}
