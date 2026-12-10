package com.sistema.rotinas.dto.rotina;

import com.sistema.rotinas.domain.enums.*;

import java.time.LocalDate;
import java.util.UUID;

public record ItemRotaResponse(
    UUID id,
    DiaSemana diaSemana,
    LocalDate dataAtividade,
    Turno turno,
    TipoAcao acao,
    UUID escolaId,
    String localDescricao,
    Deslocamento deslocamento,
    String descricao
) {}
