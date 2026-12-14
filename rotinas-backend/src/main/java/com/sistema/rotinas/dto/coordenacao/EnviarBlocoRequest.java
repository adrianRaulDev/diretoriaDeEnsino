package com.sistema.rotinas.dto.coordenacao;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record EnviarBlocoRequest(
    @NotNull LocalDate dataInicioSemana,
    String observacao
) {}
