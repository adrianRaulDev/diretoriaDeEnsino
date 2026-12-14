package com.sistema.rotinas.dto.coordenacao;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.LocalTime;

public record PrazoInternoRequest(
    @NotNull @Min(-6) @Max(4) Integer diaOffset,
    @NotNull LocalTime horaLimite,
    boolean aplicarAosRascunhosAbertos
) {}
