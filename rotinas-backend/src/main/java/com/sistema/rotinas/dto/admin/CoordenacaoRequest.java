package com.sistema.rotinas.dto.admin;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

import java.time.LocalTime;
import java.util.UUID;

public record CoordenacaoRequest(
    @NotBlank String nome,
    UUID coordenadorId,
    @Min(-6) @Max(4) Integer prazoInternoDiaOffset,
    LocalTime prazoInternoHora,
    Boolean ativa
) {}
