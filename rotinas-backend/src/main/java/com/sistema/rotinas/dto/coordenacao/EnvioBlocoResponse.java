package com.sistema.rotinas.dto.coordenacao;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

public record EnvioBlocoResponse(
    UUID id,
    UUID coordenacaoId,
    String coordenacaoNome,
    LocalDate dataInicioSemana,
    String enviadoPorNome,
    LocalDateTime dataEnvio,
    int totalEnviadasNoBloco,
    int totalPendentesNoBloco,
    String observacao
) {}
