package com.sistema.rotinas.dto.rotina;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SolicitarReaberturaRequest(
    @NotBlank @Size(min = 10, message = "Informe uma justificativa com pelo menos 10 caracteres.")
    String justificativa
) {}
