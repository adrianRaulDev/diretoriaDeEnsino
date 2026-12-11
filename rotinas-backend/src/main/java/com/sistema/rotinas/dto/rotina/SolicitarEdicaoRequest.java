package com.sistema.rotinas.dto.rotina;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SolicitarEdicaoRequest(
    @NotBlank(message = "Informe o motivo da edição.")
    @Size(min = 10, max = 1000, message = "O motivo deve ter entre 10 e 1000 caracteres.")
    String motivo
) {}
