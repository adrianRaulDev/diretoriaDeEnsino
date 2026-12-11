package com.sistema.rotinas.dto.relatorio;

import com.sistema.rotinas.dto.rotina.RotinaVersaoResponse;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public record RelatorioContexto(
    String titulo,
    String periodoDescricao,
    String filtrosDescricao,
    String emitidoPor,
    boolean incluirHistorico,
    boolean individual,
    Map<UUID, List<RotinaVersaoResponse>> historicoPorRotina
) {
    public static RelatorioContexto simples(String titulo) {
        return new RelatorioContexto(titulo, "", "Todos os registros", "Sistema de Rotinas", false, false, Map.of());
    }
}
