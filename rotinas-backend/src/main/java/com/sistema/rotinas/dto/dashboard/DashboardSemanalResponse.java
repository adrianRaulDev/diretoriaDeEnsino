package com.sistema.rotinas.dto.dashboard;

import java.util.List;

public record DashboardSemanalResponse(
    long totalSupervisores,
    long entreguesNoPrazo,
    long entreguesForaDoPrazo,
    long enviadasCoordenacao,
    long aguardandoLiberacao,
    long aguardandoEdicao,
    long pendentes,
    List<BlocoCoordenacaoResumoDto> blocos,
    List<ResumoEntregaSemanalProjection> entregas
) {}
