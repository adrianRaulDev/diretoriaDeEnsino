package com.sistema.rotinas.dto.admin;

import jakarta.validation.constraints.NotBlank;

public record EscolaRequest(
    @NotBlank String nome,
    String endereco
) {}
