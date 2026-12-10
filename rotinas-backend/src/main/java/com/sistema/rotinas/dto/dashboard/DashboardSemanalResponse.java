package com.sistema.rotinas.dto.dashboard;

import java.util.List;

public record DashboardSemanalResponse(
    long totalSupervisores,
    long entreguesNoPrazo,
    long entreguesForaDoPrazo,
    long aguardandoLiberacao,
    long pendentes,
    List<ResumoEntregaSemanalProjection> entregas
) {}
