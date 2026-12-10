package com.sistema.rotinas.dto.rotina;

import com.sistema.rotinas.domain.enums.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.UUID;

public record ItemRotaRequest(
    @NotNull DiaSemana diaSemana,
    @NotNull LocalDate dataAtividade,
    @NotNull Turno turno,
    @NotNull TipoAcao acao,
    UUID escolaId,
    @NotBlank String localDescricao,
    @NotNull Deslocamento deslocamento,
    @NotBlank @Size(min = 10) String descricao
) {}
