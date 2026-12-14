package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.Coordenacao;
import com.sistema.rotinas.domain.entity.EnvioCoordenacao;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.StatusEdicao;
import com.sistema.rotinas.domain.enums.StatusRotina;
import com.sistema.rotinas.dto.dashboard.BlocoCoordenacaoResumoDto;
import com.sistema.rotinas.dto.dashboard.DashboardSemanalResponse;
import com.sistema.rotinas.dto.dashboard.ResumoEntregaSemanalProjection;
import com.sistema.rotinas.dto.dashboard.VisitasEscolaMesProjection;
import com.sistema.rotinas.repository.CoordenacaoRepository;
import com.sistema.rotinas.repository.DashboardRepository;
import com.sistema.rotinas.repository.EnvioCoordenacaoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final DashboardRepository dashboardRepository;
    private final CoordenacaoRepository coordenacaoRepository;
    private final EnvioCoordenacaoRepository envioCoordenacaoRepository;

    @Transactional(readOnly = true)
    public DashboardSemanalResponse obterResumoSemanal(LocalDate dataReferencia, UUID coordenacaoFiltro, Usuario solicitante) {
        LocalDate segundaFeira = dataReferencia.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        UUID coordEfetiva = resolverEscopoCoordenacao(coordenacaoFiltro, solicitante);

        // Coordenador sem coordenação vinculada ainda -> retorna vazio com segurança
        if (solicitante.isCoordenador() && coordEfetiva == null) {
            return new DashboardSemanalResponse(0, 0, 0, 0, 0, 0, 0, List.of(), List.of());
        }

        List<ResumoEntregaSemanalProjection> entregas = dashboardRepository.buscarResumoSemanal(segundaFeira, coordEfetiva);

        long noPrazo = entregas.stream()
            .filter(e -> StatusRotina.ENTREGUE_NO_PRAZO.name().equals(e.getStatus()))
            .count();

        long foraDoPrazo = entregas.stream()
            .filter(e -> StatusRotina.ENTREGUE_FORA_DO_PRAZO.name().equals(e.getStatus()))
            .count();

        long enviadasCoord = entregas.stream()
            .filter(e -> StatusRotina.ENVIADO_COORDENACAO.name().equals(e.getStatus()))
            .count();

        long aguardandoLiberacao = entregas.stream()
            .filter(e -> StatusRotina.AGUARDANDO_LIBERACAO.name().equals(e.getStatus()))
            .count();

        long aguardandoEdicao = entregas.stream()
            .filter(e -> StatusEdicao.AGUARDANDO_APROVACAO.name().equals(e.getStatusEdicao()))
            .count();

        long pendentes = entregas.size() - noPrazo - foraDoPrazo;

        // Monta os blocos por Coordenação
        List<Coordenacao> coordenacoesAlvo = coordEfetiva != null
            ? coordenacaoRepository.findDetailedById(coordEfetiva).map(List::of).orElse(List.of())
            : coordenacaoRepository.findAtivasWithCoordenador();

        Map<UUID, EnvioCoordenacao> enviosPorCoord = envioCoordenacaoRepository.findByDataInicioSemana(segundaFeira)
            .stream()
            .collect(Collectors.toMap(
                ec -> ec.getCoordenacao().getId(),
                Function.identity(),
                (a, b) -> a
            ));

        Map<UUID, List<ResumoEntregaSemanalProjection>> entregasPorCoord = entregas.stream()
            .filter(e -> e.getCoordenacaoId() != null)
            .collect(Collectors.groupingBy(ResumoEntregaSemanalProjection::getCoordenacaoId));

        List<BlocoCoordenacaoResumoDto> blocos = new ArrayList<>();
        for (Coordenacao c : coordenacoesAlvo) {
            List<ResumoEntregaSemanalProjection> lista = entregasPorCoord.getOrDefault(c.getId(), List.of());
            EnvioCoordenacao envio = enviosPorCoord.get(c.getId());

            long bNoPrazo = lista.stream().filter(e -> StatusRotina.ENTREGUE_NO_PRAZO.name().equals(e.getStatus())).count();
            long bFora = lista.stream().filter(e -> StatusRotina.ENTREGUE_FORA_DO_PRAZO.name().equals(e.getStatus())).count();
            long bNaCoord = lista.stream().filter(e -> StatusRotina.ENVIADO_COORDENACAO.name().equals(e.getStatus())).count();
            long bAguardLib = lista.stream().filter(e -> StatusRotina.AGUARDANDO_LIBERACAO.name().equals(e.getStatus())).count();
            long bAguardEd = lista.stream().filter(e -> StatusEdicao.AGUARDANDO_APROVACAO.name().equals(e.getStatusEdicao())).count();
            long bPend = lista.size() - bNoPrazo - bFora;

            blocos.add(new BlocoCoordenacaoResumoDto(
                c.getId(),
                c.getNome(),
                c.getCoordenador() != null ? c.getCoordenador().getId() : null,
                c.getCoordenador() != null ? c.getCoordenador().getNome() : null,
                c.getPrazoInternoDiaOffset(),
                c.getPrazoInternoHora(),
                c.calcularPrazoInterno(segundaFeira),
                envio != null,
                envio != null ? envio.getDataEnvio() : null,
                envio != null && envio.getEnviadoPor() != null ? envio.getEnviadoPor().getNome() : null,
                envio != null ? envio.getObservacao() : null,
                lista.size(),
                bNoPrazo,
                bFora,
                bNaCoord,
                bAguardLib,
                bAguardEd,
                bPend
            ));
        }

        return new DashboardSemanalResponse(
            entregas.size(),
            noPrazo,
            foraDoPrazo,
            enviadasCoord,
            aguardandoLiberacao,
            aguardandoEdicao,
            pendentes,
            blocos,
            entregas
        );
    }

    @Transactional(readOnly = true)
    public List<VisitasEscolaMesProjection> obterVisitasMensais(int mes, int ano, UUID coordenacaoFiltro, Usuario solicitante) {
        UUID coordEfetiva = resolverEscopoCoordenacao(coordenacaoFiltro, solicitante);
        if (solicitante.isCoordenador() && coordEfetiva == null) {
            return List.of();
        }
        return dashboardRepository.contarVisitasMensais(mes, ano, coordEfetiva);
    }

    private UUID resolverEscopoCoordenacao(UUID filtroSolicitado, Usuario solicitante) {
        if (solicitante.isCoordenador()) {
            if (solicitante.getCoordenacao() != null) {
                return solicitante.getCoordenacao().getId();
            }
            return coordenacaoRepository.findByCoordenadorId(solicitante.getId())
                .map(Coordenacao::getId)
                .orElse(null);
        }
        return filtroSolicitado;
    }
}
