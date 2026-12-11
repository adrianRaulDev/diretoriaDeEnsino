package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.enums.StatusEdicao;
import com.sistema.rotinas.domain.enums.StatusRotina;
import com.sistema.rotinas.dto.dashboard.DashboardSemanalResponse;
import com.sistema.rotinas.dto.dashboard.ResumoEntregaSemanalProjection;
import com.sistema.rotinas.dto.dashboard.VisitasEscolaMesProjection;
import com.sistema.rotinas.repository.DashboardRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final DashboardRepository dashboardRepository;

    @Transactional(readOnly = true)
    public DashboardSemanalResponse obterResumoSemanal(LocalDate dataReferencia) {
        LocalDate segundaFeira = dataReferencia.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        List<ResumoEntregaSemanalProjection> entregas = dashboardRepository.buscarResumoSemanal(segundaFeira);

        long noPrazo = entregas.stream()
            .filter(e -> StatusRotina.ENTREGUE_NO_PRAZO.name().equals(e.getStatus()))
            .count();

        long foraDoPrazo = entregas.stream()
            .filter(e -> StatusRotina.ENTREGUE_FORA_DO_PRAZO.name().equals(e.getStatus()))
            .count();

        long aguardandoLiberacao = entregas.stream()
            .filter(e -> StatusRotina.AGUARDANDO_LIBERACAO.name().equals(e.getStatus()))
            .count();

        long aguardandoEdicao = entregas.stream()
            .filter(e -> StatusEdicao.AGUARDANDO_APROVACAO.name().equals(e.getStatusEdicao()))
            .count();

        long pendentes = entregas.size() - noPrazo - foraDoPrazo;

        return new DashboardSemanalResponse(
            entregas.size(),
            noPrazo,
            foraDoPrazo,
            aguardandoLiberacao,
            aguardandoEdicao,
            pendentes,
            entregas
        );
    }

    @Transactional(readOnly = true)
    public List<VisitasEscolaMesProjection> obterVisitasMensais(int mes, int ano) {
        return dashboardRepository.contarVisitasMensais(mes, ano);
    }
}
