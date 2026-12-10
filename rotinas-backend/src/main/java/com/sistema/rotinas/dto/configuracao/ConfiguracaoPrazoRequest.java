package com.sistema.rotinas.dto.configuracao;

import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.LocalTime;

public record ConfiguracaoPrazoRequest(
    @NotNull @Min(-3) @Max(4) Integer diaOffset,
    @NotNull @JsonFormat(pattern = "HH:mm") LocalTime horaLimite,
    boolean aplicarAosRascunhosAbertos
) {}
