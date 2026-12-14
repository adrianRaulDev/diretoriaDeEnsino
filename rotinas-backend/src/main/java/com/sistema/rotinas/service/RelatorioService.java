package com.sistema.rotinas.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sistema.rotinas.domain.entity.Coordenacao;
import com.sistema.rotinas.domain.entity.ItemRota;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.entity.RotinaVersao;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.*;
import com.sistema.rotinas.dto.relatorio.*;
import com.sistema.rotinas.dto.rotina.AlteracaoCampoDto;
import com.sistema.rotinas.dto.rotina.ItemRotaResponse;
import com.sistema.rotinas.dto.rotina.RotinaVersaoResponse;
import com.sistema.rotinas.repository.CoordenacaoRepository;
import com.sistema.rotinas.repository.RotinaSemanalRepository;
import com.sistema.rotinas.repository.RotinaVersaoRepository;
import com.sistema.rotinas.util.PeriodoRelatorioCalculator;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RelatorioService {

    private static final DateTimeFormatter DATE_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final List<StatusRotina> STATUS_ENTREGUES = List.of(
        StatusRotina.ENTREGUE_NO_PRAZO,
        StatusRotina.ENTREGUE_FORA_DO_PRAZO
    );

    private final RotinaSemanalRepository rotinaRepo;
    private final RotinaVersaoRepository versaoRepo;
    private final CoordenacaoRepository coordenacaoRepo;
    private final RelatorioPdfService pdfService;
    private final RelatorioExcelService excelService;
    private final ObjectMapper objectMapper;

    public record ArquivoRelatorio(String filename, byte[] bytes) {}

    @Transactional(readOnly = true)
    public ArquivoRelatorio gerarIndividual(
        UUID rotinaId,
        String formato,
        boolean incluirHistorico,
        Usuario solicitante
    ) {
        RotinaSemanal rotina = rotinaRepo.findDetailedById(rotinaId)
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        validarAcessoIndividual(rotina, solicitante);

        String periodo = "Semana de " + rotina.getDataInicioSemana().format(DATE_BR)
            + " a " + rotina.getDataInicioSemana().plusDays(4).format(DATE_BR);
        Map<UUID, List<RotinaVersaoResponse>> historico = incluirHistorico
            ? carregarHistorico(List.of(rotina))
            : Map.of();

        RelatorioContexto ctx = new RelatorioContexto(
            "Relatório Individual de Rotina Semanal",
            periodo,
            incluirHistorico ? "Com histórico de versões" : "Versão vigente",
            solicitante.getNome(),
            incluirHistorico,
            true,
            historico
        );

        String slugNome = sanitizarSlug(rotina.getUsuario().getNome());
        if ("excel".equalsIgnoreCase(formato)) {
            byte[] xlsx = excelService.gerarRelatorioExecutivo(List.of(rotina), ctx);
            return new ArquivoRelatorio("rotina-" + slugNome + "-" + rotina.getDataInicioSemana() + ".xlsx", xlsx);
        }
        byte[] pdf = pdfService.gerarRelatorioCompleto(List.of(rotina), ctx);
        return new ArquivoRelatorio("rotina-" + slugNome + "-" + rotina.getDataInicioSemana() + ".pdf", pdf);
    }

    @Transactional(readOnly = true)
    public RelatorioPeriodoResumoResponse obterResumoPeriodo(
        TipoPeriodoRelatorio tipoPeriodo,
        Integer ano,
        Integer numeroPeriodo,
        LocalDate dataInicio,
        LocalDate dataFim,
        UUID coordenacaoId,
        String divisao,
        StatusRotina status,
        boolean apenasEditadas,
        UUID usuarioId,
        Usuario solicitante
    ) {
        var intervalo = PeriodoRelatorioCalculator.calcular(tipoPeriodo, ano, numeroPeriodo, dataInicio, dataFim);
        UUID coordEfetiva = resolverEscopoCoordenacao(coordenacaoId, solicitante);

        List<CoordenacaoOpcaoDto> opcoesCoord = solicitante.isCoordenador()
            ? (coordEfetiva != null
                ? coordenacaoRepo.findById(coordEfetiva).map(c -> List.of(new CoordenacaoOpcaoDto(c.getId(), c.getNome()))).orElse(List.of())
                : List.of())
            : coordenacaoRepo.findAtivasWithCoordenador().stream()
                .map(c -> new CoordenacaoOpcaoDto(c.getId(), c.getNome()))
                .toList();

        List<RotinaSemanal> basePeriodo = (solicitante.isCoordenador() && coordEfetiva == null)
            ? List.of()
            : buscarNoIntervalo(intervalo.inicio(), intervalo.fimInclusivo());

        List<String> divisoesDisponiveis = opcoesCoord.stream().map(CoordenacaoOpcaoDto::nome).toList();
        List<RotinaSemanal> filtradas = aplicarFiltros(basePeriodo, coordEfetiva, divisao, status, apenasEditadas, usuarioId);

        long noPrazo = filtradas.stream().filter(r -> r.getStatus() == StatusRotina.ENTREGUE_NO_PRAZO).count();
        long foraPrazo = filtradas.stream().filter(r -> r.getStatus() == StatusRotina.ENTREGUE_FORA_DO_PRAZO).count();
        long editadas = filtradas.stream().filter(r -> Boolean.TRUE.equals(r.getEditada())).count();
        List<ItemRota> itens = filtradas.stream().flatMap(r -> r.getItens().stream()).toList();
        long visitas = itens.stream().filter(i -> i.getDeslocamento() == Deslocamento.APLICA).count();

        Map<String, Long> porAcao = new LinkedHashMap<>();
        for (TipoAcao a : TipoAcao.values()) {
            porAcao.put(a.name(), itens.stream().filter(i -> i.getAcao() == a).count());
        }

        Map<String, Long> porCoord = filtradas.stream().collect(Collectors.groupingBy(
            r -> {
                String cn = r.getUsuario().getCoordenacaoNomeSeguro();
                return cn != null && !cn.isBlank() ? cn : "Sem Coordenação";
            },
            TreeMap::new,
            Collectors.counting()
        ));

        List<RelatorioRotinaItemDto> dtos = filtradas.stream().map(r -> {
            UUID cid = r.getUsuario().getCoordenacao() != null ? r.getUsuario().getCoordenacao().getId() : null;
            String cname = r.getUsuario().getCoordenacaoNomeSeguro();
            return new RelatorioRotinaItemDto(
                r.getId(),
                r.getUsuario().getId(),
                r.getUsuario().getNome(),
                r.getUsuario().getFuncao() != null ? r.getUsuario().getFuncao().name() : null,
                cid,
                cname,
                cname,
                r.getDataInicioSemana(),
                r.getStatus(),
                r.getStatus().getLabel(),
                r.getDataEnvio(),
                Boolean.TRUE.equals(r.getEditada()),
                r.getVersaoAtual() != null ? r.getVersaoAtual() : 1,
                r.getItens().stream().filter(i -> i.getDeslocamento() == Deslocamento.APLICA).count(),
                r.getJustificativaPdfNome() != null && !r.getJustificativaPdfNome().isBlank(),
                r.getJustificativaPdfNome()
            );
        }).toList();

        return new RelatorioPeriodoResumoResponse(
            intervalo.descricao(),
            intervalo.inicio(),
            intervalo.fimInclusivo(),
            filtradas.size(),
            noPrazo,
            foraPrazo,
            editadas,
            itens.size(),
            visitas,
            porAcao,
            porCoord,
            divisoesDisponiveis,
            opcoesCoord,
            dtos
        );
    }

    @Transactional(readOnly = true)
    public ArquivoRelatorio gerarConsolidadoPeriodo(
        TipoPeriodoRelatorio tipoPeriodo,
        Integer ano,
        Integer numeroPeriodo,
        LocalDate dataInicio,
        LocalDate dataFim,
        UUID coordenacaoId,
        String divisao,
        StatusRotina status,
        boolean apenasEditadas,
        UUID usuarioId,
        boolean incluirHistorico,
        String formato,
        Usuario solicitante
    ) {
        var intervalo = PeriodoRelatorioCalculator.calcular(tipoPeriodo, ano, numeroPeriodo, dataInicio, dataFim);
        UUID coordEfetiva = resolverEscopoCoordenacao(coordenacaoId, solicitante);

        List<RotinaSemanal> rotinas = (solicitante.isCoordenador() && coordEfetiva == null)
            ? List.of()
            : aplicarFiltros(
                buscarNoIntervalo(intervalo.inicio(), intervalo.fimInclusivo()),
                coordEfetiva,
                divisao,
                status,
                apenasEditadas,
                usuarioId
            );

        String nomeCoord = coordEfetiva != null
            ? coordenacaoRepo.findById(coordEfetiva).map(Coordenacao::getNome).orElse(divisao)
            : divisao;

        Map<UUID, List<RotinaVersaoResponse>> historico = incluirHistorico
            ? carregarHistorico(rotinas)
            : Map.of();

        RelatorioContexto ctx = new RelatorioContexto(
            nomeCoord != null && !nomeCoord.isBlank() && !"TODAS".equalsIgnoreCase(nomeCoord)
                ? "Relatório da Coordenação — " + nomeCoord
                : "Relatório Consolidado de Rotinas Semanais",
            intervalo.descricao(),
            descreverFiltros(nomeCoord, status, apenasEditadas, incluirHistorico),
            solicitante.getNome(),
            incluirHistorico,
            false,
            historico
        );

        String slugCoord = (nomeCoord != null && !nomeCoord.isBlank() && !"TODAS".equalsIgnoreCase(nomeCoord))
            ? "-" + sanitizarSlug(nomeCoord)
            : "";

        if ("excel".equalsIgnoreCase(formato)) {
            byte[] xlsx = excelService.gerarRelatorioExecutivo(rotinas, ctx);
            return new ArquivoRelatorio("relatorio-rotinas" + slugCoord + "-" + intervalo.slugArquivo() + ".xlsx", xlsx);
        }
        byte[] pdf = pdfService.gerarRelatorioCompleto(rotinas, ctx);
        return new ArquivoRelatorio("relatorio-rotinas" + slugCoord + "-" + intervalo.slugArquivo() + ".pdf", pdf);
    }

    private void validarAcessoIndividual(RotinaSemanal rotina, Usuario solicitante) {
        if (solicitante.isGestorDiretoria()) return;
        if (rotina.getUsuario().getId().equals(solicitante.getId())) return;
        if (solicitante.isCoordenador()
            && solicitante.getCoordenacao() != null
            && rotina.getUsuario().getCoordenacao() != null
            && solicitante.getCoordenacao().getId().equals(rotina.getUsuario().getCoordenacao().getId())) {
            return;
        }
        throw new AccessDeniedException("Você não tem permissão para baixar o relatório desta rotina.");
    }

    private UUID resolverEscopoCoordenacao(UUID solicitado, Usuario user) {
        if (user.isCoordenador()) {
            if (user.getCoordenacao() != null) return user.getCoordenacao().getId();
            return coordenacaoRepo.findByCoordenadorId(user.getId()).map(Coordenacao::getId).orElse(null);
        }
        return solicitado;
    }

    private List<RotinaSemanal> buscarNoIntervalo(LocalDate inicio, LocalDate fim) {
        return rotinaRepo.findByDataInicioSemanaBetweenAndStatusInOrderByDataInicioSemanaDescUsuarioNomeAsc(
            inicio, fim, STATUS_ENTREGUES
        );
    }

    private List<RotinaSemanal> aplicarFiltros(
        List<RotinaSemanal> rotinas,
        UUID coordenacaoId,
        String divisao,
        StatusRotina status,
        boolean apenasEditadas,
        UUID usuarioId
    ) {
        return rotinas.stream()
            .filter(r -> coordenacaoId == null
                || (r.getUsuario().getCoordenacao() != null && coordenacaoId.equals(r.getUsuario().getCoordenacao().getId())))
            .filter(r -> coordenacaoId != null || divisao == null || divisao.isBlank() || "TODAS".equalsIgnoreCase(divisao)
                || divisao.equalsIgnoreCase(r.getUsuario().getCoordenacaoNomeSeguro()))
            .filter(r -> status == null || r.getStatus() == status)
            .filter(r -> !apenasEditadas || Boolean.TRUE.equals(r.getEditada()))
            .filter(r -> usuarioId == null || r.getUsuario().getId().equals(usuarioId))
            .toList();
    }

    private Map<UUID, List<RotinaVersaoResponse>> carregarHistorico(List<RotinaSemanal> rotinas) {
        List<UUID> ids = rotinas.stream().map(RotinaSemanal::getId).toList();
        if (ids.isEmpty()) return Map.of();

        List<RotinaVersao> versoes = versaoRepo.findByRotinaIdInOrderByRotinaIdAscNumeroVersaoDesc(ids);
        Map<UUID, List<RotinaVersaoResponse>> mapa = new HashMap<>();
        for (RotinaVersao v : versoes) {
            UUID rid = v.getRotina().getId();
            mapa.computeIfAbsent(rid, k -> new ArrayList<>()).add(new RotinaVersaoResponse(
                v.getId(),
                v.getNumeroVersao(),
                v.getStatusNoMomento(),
                v.getStatusNoMomento().getLabel(),
                v.getMotivoEdicao(),
                v.getAlteradoPorNome(),
                v.getAprovadoPorNome(),
                v.getCriadoEm(),
                desserializarAlteracoes(v.getAlteracoesJson()),
                desserializarItens(v.getItensJson())
            ));
        }
        return mapa;
    }

    private String descreverFiltros(String coordNome, StatusRotina status, boolean apenasEditadas, boolean incluirHistorico) {
        List<String> partes = new ArrayList<>();
        partes.add(coordNome != null && !coordNome.isBlank() && !"TODAS".equalsIgnoreCase(coordNome)
            ? "Coordenação: " + coordNome : "Coordenação: Todas");
        if (status != null) partes.add("Status: " + status.getLabel());
        if (apenasEditadas) partes.add("Somente Editadas");
        if (incluirHistorico) partes.add("Com Histórico");
        return String.join(" · ", partes);
    }

    private String sanitizarSlug(String valor) {
        if (valor == null) return "rotina";
        return valor.toLowerCase(Locale.ROOT)
            .replaceAll("[^a-z0-9]+", "-")
            .replaceAll("(^-|-$)", "");
    }

    private List<AlteracaoCampoDto> desserializarAlteracoes(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private List<ItemRotaResponse> desserializarItens(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}
