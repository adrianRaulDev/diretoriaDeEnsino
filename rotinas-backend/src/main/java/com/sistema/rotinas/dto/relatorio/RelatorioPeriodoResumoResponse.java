package com.sistema.rotinas.dto.relatorio;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public record RelatorioPeriodoResumoResponse(
    String periodoDescricao,
    LocalDate dataInicio,
    LocalDate dataFim,
    long totalRotinas,
    long entreguesNoPrazo,
    long entreguesForaDoPrazo,
    long totalEditadas,
    long totalTurnos,
    long totalVisitasCampo,
    Map<String, Long> porAcao,
    Map<String, Long> porDivisao,
    List<String> divisoesDisponiveis,
    List<CoordenacaoOpcaoDto> coordenacoesDisponiveis,
    List<RelatorioRotinaItemDto> rotinas
) {}
