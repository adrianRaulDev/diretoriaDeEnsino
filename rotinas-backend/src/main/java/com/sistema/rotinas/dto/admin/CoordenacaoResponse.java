package com.sistema.rotinas.dto.admin;

import java.time.LocalTime;
import java.util.UUID;

public record CoordenacaoResponse(
    UUID id,
    String nome,
    UUID coordenadorId,
    String coordenadorNome,
    Integer prazoInternoDiaOffset,
    LocalTime prazoInternoHora,
    Boolean ativa,
    long totalMembros
) {}
