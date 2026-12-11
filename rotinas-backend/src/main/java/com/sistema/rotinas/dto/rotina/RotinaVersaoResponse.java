package com.sistema.rotinas.dto.rotina;

import com.sistema.rotinas.domain.enums.StatusRotina;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record RotinaVersaoResponse(
    UUID id,
    Integer numeroVersao,
    StatusRotina statusNoMomento,
    String statusNoMomentoLabel,
    String motivoEdicao,
    String alteradoPorNome,
    String aprovadoPorNome,
    LocalDateTime criadoEm,
    List<AlteracaoCampoDto> alteracoes,
    List<ItemRotaResponse> itens
) {}
