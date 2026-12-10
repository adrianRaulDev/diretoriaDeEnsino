package com.sistema.rotinas.dto.configuracao;

import com.fasterxml.jackson.annotation.JsonFormat;

import java.time.LocalDateTime;
import java.time.LocalTime;

public record ConfiguracaoPrazoResponse(
    Integer diaOffset,
    @JsonFormat(pattern = "HH:mm") LocalTime horaLimite,
    String atualizadoPorNome,
    LocalDateTime atualizadoEm
) {}
