package com.sistema.rotinas.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sistema.rotinas.domain.entity.*;
import com.sistema.rotinas.domain.enums.*;
import com.sistema.rotinas.dto.admin.EscolaResponse;
import com.sistema.rotinas.dto.rotina.*;
import com.sistema.rotinas.exception.BusinessException;
import com.sistema.rotinas.exception.PrazoExpiradoException;
import com.sistema.rotinas.mapper.DomainMapper;
import com.sistema.rotinas.repository.*;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RotinaService {

    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");
    private static final DateTimeFormatter DATE_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATE_TIME_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
    private static final int TOTAL_TURNOS_SEMANA = 10;
    private static final long MAX_PDF_BYTES = 5L * 1024L * 1024L;

    private final RotinaSemanalRepository rotinaRepository;
    private final RotinaVersaoRepository rotinaVersaoRepository;
    private final EnvioCoordenacaoRepository envioCoordenacaoRepository;
    private final CoordenacaoRepository coordenacaoRepository;
    private final EscolaRepository escolaRepository;
    private final UsuarioRepository usuarioRepository;
    private final NotificacaoService notificacaoService;
    private final ConfiguracaoPrazoService configuracaoPrazoService;
    private final DomainMapper mapper;
    private final ObjectMapper objectMapper;

    public record PdfAnexoDownload(String nomeArquivo, byte[] dados) {}

    @Transactional(readOnly = true)
    public List<EscolaResponse> listarMinhasEscolas(Usuario usuario) {
        if (usuario.getPerfil() == Perfil.ADMIN) {
            return escolaRepository.findByAtivaTrueOrderByNomeAsc().stream()
                .map(mapper::toEscolaResponse)
                .toList();
        }

        Usuario managed = usuarioRepository.findByIdWithEscolas(usuario.getId())
            .orElseThrow(() -> new EntityNotFoundException("Usuário não encontrado."));

        return managed.getEscolasVinculadas().stream()
            .filter(e -> Boolean.TRUE.equals(e.getAtiva()))
            .sorted(Comparator.comparing(Escola::getNome, String.CASE_INSENSITIVE_ORDER))
            .map(mapper::toEscolaResponse)
            .toList();
    }

    @Transactional
    public RotinaResponse buscarOuCriarRascunho(Usuario usuario, LocalDate dataReferencia) {
        LocalDate segundaFeira = dataReferencia.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));

        RotinaSemanal rotina = rotinaRepository
            .findByUsuarioIdAndDataInicioSemana(usuario.getId(), segundaFeira)
            .orElseGet(() -> criarNovoRascunho(usuario, segundaFeira));

        // Atualiza prazo interno se a coordenação existir e ainda não estiver gravado no rascunho
        if (rotina.getPrazoInternoLimite() == null && usuario.getCoordenacao() != null && !usuario.isCoordenador()) {
            rotina.setPrazoInternoLimite(usuario.getCoordenacao().calcularPrazoInterno(segundaFeira));
            rotina = rotinaRepository.save(rotina);
        }

        return mapper.toRotinaResponse(rotina, blocoJaEnviado(rotina));
    }

    @Transactional(readOnly = true)
    public List<MeuHistoricoRotinaItemResponse> listarMeuHistorico(
        Usuario usuario,
        Integer ano,
        StatusRotina status
    ) {
        List<StatusRotina> statuses = (status == StatusRotina.ENTREGUE_NO_PRAZO
            || status == StatusRotina.ENTREGUE_FORA_DO_PRAZO
            || status == StatusRotina.ENVIADO_COORDENACAO)
            ? List.of(status)
            : List.of(
                StatusRotina.ENTREGUE_NO_PRAZO,
                StatusRotina.ENTREGUE_FORA_DO_PRAZO,
                StatusRotina.ENVIADO_COORDENACAO
            );

        return rotinaRepository
            .findByUsuarioIdAndStatusInOrderByDataInicioSemanaDesc(usuario.getId(), statuses)
            .stream()
            .filter(r -> ano == null || r.getDataInicioSemana().getYear() == ano)
            .map(r -> new MeuHistoricoRotinaItemResponse(
                r.getId(),
                r.getDataInicioSemana(),
                r.getPrazoLimite(),
                r.getStatus(),
                r.getStatus().getLabel(),
                r.getDataEnvio(),
                r.getDataEnvioCoordenacao(),
                Boolean.TRUE.equals(r.getEditada()),
                r.getVersaoAtual() != null ? r.getVersaoAtual() : 1,
                r.getUltimaEdicaoEm(),
                r.getStatusEdicao() != null ? r.getStatusEdicao() : StatusEdicao.NENHUMA,
                r.getMotivoSolicitacaoEdicao(),
                r.getJustificativaAtraso(),
                r.getJustificativaPdfNome(),
                r.getItens().size(),
                r.getItens().stream().filter(i -> i.getDeslocamento() == Deslocamento.APLICA).count()
            ))
            .toList();
    }

    @Transactional(readOnly = true)
    public RotinaResponse buscarDetalhada(UUID rotinaId, Usuario solicitante) {
        RotinaSemanal rotina = rotinaRepository.findDetailedById(rotinaId)
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        validarAcessoLeitura(rotina, solicitante);
        return mapper.toRotinaResponse(rotina, blocoJaEnviado(rotina));
    }

    @Transactional
    public RotinaResponse salvarRascunho(UUID rotinaId, Usuario supervisor, SalvarRascunhoRequest request) {
        RotinaSemanal rotina = rotinaRepository.findByIdAndUsuarioId(rotinaId, supervisor.getId())
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        boolean blocoEnviado = blocoJaEnviado(rotina);
        boolean podeEditar = rotina.getStatus() == StatusRotina.RASCUNHO
            || rotina.getStatus() == StatusRotina.LIBERADO_ATRASO
            || (rotina.getStatus() == StatusRotina.ENVIADO_COORDENACAO && !blocoEnviado);

        if (!podeEditar) {
            throw new BusinessException("Esta rotina não pode mais ser editada livremente no status atual: "
                + rotina.getStatus().getLabel());
        }

        validarDuplicidadeTurnos(request.itens());

        rotina.getItens().clear();
        rotinaRepository.saveAndFlush(rotina);

        List<ItemRota> novosItens = request.itens().stream()
            .map(req -> converterParaEntidade(req, rotina))
            .toList();

        rotina.adicionarItens(novosItens);

        // Se já estava ENVIADO_COORDENACAO e o bloco ainda não foi enviado ao Diretor, mantém o status e atualiza horário
        if (rotina.getStatus() == StatusRotina.ENVIADO_COORDENACAO) {
            LocalDateTime agora = LocalDateTime.now(ZONE_BR);
            rotina.setDataEnvioCoordenacao(agora);
            if (rotina.getPrazoInternoLimite() != null) {
                rotina.setAtrasoPrazoInterno(agora.isAfter(rotina.getPrazoInternoLimite()));
            }
        }

        RotinaSemanal salva = rotinaRepository.save(rotina);
        return mapper.toRotinaResponse(salva, blocoEnviado);
    }

    @Transactional
    public RotinaResponse enviarRotina(UUID rotinaId, Usuario usuario) {
        RotinaSemanal rotina = rotinaRepository.findByIdAndUsuarioId(rotinaId, usuario.getId())
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        if (isEntregue(rotina.getStatus())) {
            throw new BusinessException("Esta rotina já foi entregue à Diretoria de Ensino.");
        }

        if (rotina.getStatus() == StatusRotina.AGUARDANDO_LIBERACAO) {
            throw new BusinessException("Aguarde a liberação do Diretor de Ensino para enviar em atraso.");
        }

        if (rotina.getItens().size() < TOTAL_TURNOS_SEMANA) {
            throw new BusinessException(
                "Preencha todos os 10 turnos (Segunda a Sexta, Matutino e Vespertino) antes de enviar."
            );
        }

        LocalDateTime agora = LocalDateTime.now(ZONE_BR);
        boolean prazoDiretorExpirado = agora.isAfter(rotina.getPrazoLimite());
        Coordenacao coord = usuario.getCoordenacao();
        boolean blocoEnviado = coord != null
            && envioCoordenacaoRepository.existsByCoordenacaoIdAndDataInicioSemana(
                coord.getId(), rotina.getDataInicioSemana()
            );

        // Caso 1: Entrega individual já liberada com atraso pelo Diretor de Ensino
        if (rotina.getStatus() == StatusRotina.LIBERADO_ATRASO) {
            rotina.setStatus(StatusRotina.ENTREGUE_FORA_DO_PRAZO);
            rotina.setDataEnvio(agora);
            RotinaSemanal salva = rotinaRepository.save(rotina);

            notificacaoService.notificarDiretores(
                salva,
                TipoNotificacao.ROTINA_ENVIADA,
                String.format("%s enviou a rotina individual em atraso da semana de %s (%s).",
                    usuario.getNome(),
                    salva.getDataInicioSemana().format(DATE_BR),
                    salva.getStatus().getLabel())
            );
            notificarCoordenadorSeExistir(salva, coord, usuario,
                String.format("%s entregou a rotina em atraso (semana de %s) após liberação da Diretoria.",
                    usuario.getNome(), salva.getDataInicioSemana().format(DATE_BR)));

            return mapper.toRotinaResponse(salva, blocoEnviado);
        }

        // Caso 2: Prazo oficial da Diretoria expirou -> exige liberação individual do Diretor
        if (prazoDiretorExpirado) {
            throw new PrazoExpiradoException(
                "O prazo de entrega expirou em " + rotina.getPrazoLimite().format(DATE_TIME_BR)
                + ". Solicite a liberação individual de envio em atraso ao Diretor de Ensino."
            );
        }

        // Caso 3: Usuário pertence a uma Coordenação (fluxo em 2 etapas)
        if (coord != null && usuario.getPerfil() == Perfil.SUPERVISOR) {
            // Se o bloco da coordenação JÁ foi enviado ao Diretor e este funcionário ficou pendente,
            // precisa solicitar liberação individual em atraso ao Diretor de Ensino.
            if (blocoEnviado) {
                throw new PrazoExpiradoException(
                    "O bloco da coordenação " + coord.getNome() + " já foi enviado à Diretoria de Ensino. "
                    + "Solicite liberação individual de envio em atraso ao Diretor de Ensino."
                );
            }

            // Bloco ainda não enviado -> marca pronta na Coordenação (editável livremente até o bloco ser enviado!)
            rotina.setStatus(StatusRotina.ENVIADO_COORDENACAO);
            rotina.setDataEnvioCoordenacao(agora);
            if (!usuario.isCoordenador()) {
                LocalDateTime prazoInterno = rotina.getPrazoInternoLimite() != null
                    ? rotina.getPrazoInternoLimite()
                    : coord.calcularPrazoInterno(rotina.getDataInicioSemana());
                rotina.setPrazoInternoLimite(prazoInterno);
                rotina.setAtrasoPrazoInterno(agora.isAfter(prazoInterno));
            }

            RotinaSemanal salva = rotinaRepository.save(rotina);

            if (!usuario.isCoordenador()) {
                String sufixoInterno = Boolean.TRUE.equals(salva.getAtrasoPrazoInterno())
                    ? " (após o prazo interno)"
                    : "";
                notificarCoordenadorSeExistir(
                    salva,
                    coord,
                    usuario,
                    String.format("%s enviou a rotina da semana de %s para a coordenação%s.",
                        usuario.getNome(), salva.getDataInicioSemana().format(DATE_BR), sufixoInterno)
                );
            }

            return mapper.toRotinaResponse(salva, false);
        }

        // Caso 4: Fallback para usuário sem coordenação (envio direto à Diretoria)
        rotina.setStatus(StatusRotina.ENTREGUE_NO_PRAZO);
        rotina.setDataEnvio(agora);
        RotinaSemanal salva = rotinaRepository.save(rotina);

        notificacaoService.notificarDiretores(
            salva,
            TipoNotificacao.ROTINA_ENVIADA,
            String.format("%s enviou a rotina da semana de %s (%s).",
                usuario.getNome(),
                salva.getDataInicioSemana().format(DATE_BR),
                salva.getStatus().getLabel())
        );

        return mapper.toRotinaResponse(salva, false);
    }

    @Transactional
    public void solicitarReabertura(UUID rotinaId, Usuario supervisor, String justificativa) {
        solicitarReaberturaComPdf(rotinaId, supervisor, justificativa, null);
    }

    @Transactional
    public void solicitarReaberturaComPdf(
        UUID rotinaId,
        Usuario supervisor,
        String justificativa,
        MultipartFile arquivoPdf
    ) {
        if (justificativa == null || justificativa.trim().length() < 10) {
            throw new BusinessException("A justificativa do atraso deve ter pelo menos 10 caracteres.");
        }

        RotinaSemanal rotina = rotinaRepository.findByIdAndUsuarioId(rotinaId, supervisor.getId())
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        if (isEntregue(rotina.getStatus())) {
            throw new BusinessException("Esta rotina já foi entregue.");
        }

        if (arquivoPdf != null && !arquivoPdf.isEmpty()) {
            validarEAnexarPdf(rotina, arquivoPdf);
        }

        rotina.setStatus(StatusRotina.AGUARDANDO_LIBERACAO);
        rotina.setJustificativaAtraso(justificativa.trim());
        rotinaRepository.save(rotina);

        String sufixoAnexo = rotina.getJustificativaPdfNome() != null
            ? " [Anexo PDF: " + rotina.getJustificativaPdfNome() + "]"
            : "";

        notificacaoService.notificarDiretores(
            rotina,
            TipoNotificacao.SOLICITACAO_REABERTURA,
            String.format("%s solicitou liberação individual de envio em atraso da semana de %s. Justificativa: \"%s\"%s",
                supervisor.getNome(),
                rotina.getDataInicioSemana().format(DATE_BR),
                justificativa.trim(),
                sufixoAnexo)
        );
    }

    @Transactional(readOnly = true)
    public PdfAnexoDownload baixarJustificativaPdf(UUID rotinaId, Usuario solicitante) {
        RotinaSemanal rotina = rotinaRepository.findDetailedById(rotinaId)
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        validarAcessoLeitura(rotina, solicitante);

        if (rotina.getJustificativaPdfDados() == null || rotina.getJustificativaPdfDados().length == 0) {
            throw new EntityNotFoundException("Nenhum anexo PDF encontrado para esta rotina.");
        }

        String nome = rotina.getJustificativaPdfNome() != null
            ? rotina.getJustificativaPdfNome()
            : "justificativa.pdf";
        return new PdfAnexoDownload(nome, rotina.getJustificativaPdfDados());
    }

    @Transactional
    public void liberarEnvioEmAtraso(UUID rotinaId, Usuario diretor) {
        RotinaSemanal rotina = rotinaRepository.findDetailedById(rotinaId)
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        if (isEntregue(rotina.getStatus())) {
            throw new BusinessException("Não é possível liberar uma rotina que já foi entregue.");
        }

        rotina.setStatus(StatusRotina.LIBERADO_ATRASO);
        rotina.setLiberadoPor(diretor);
        rotina.setDataLiberacao(LocalDateTime.now(ZONE_BR));
        rotinaRepository.save(rotina);

        notificacaoService.notificarUsuario(
            rotina.getUsuario(),
            rotina,
            TipoNotificacao.REABERTURA_LIBERADA,
            String.format("Seu envio da semana de %s foi liberado por %s. A entrega será registrada com atraso apenas na sua rotina.",
                rotina.getDataInicioSemana().format(DATE_BR),
                diretor.getNome())
        );
    }

    // =========================================================================
    // FLUXO DE EDIÇÃO PÓS-ENVIO COM APROVAÇÃO DO DIRETOR E VERSIONAMENTO
    // =========================================================================

    @Transactional
    public RotinaResponse solicitarEdicao(UUID rotinaId, Usuario supervisor, String motivo) {
        if (motivo == null || motivo.trim().length() < 10) {
            throw new BusinessException("Informe um motivo com pelo menos 10 caracteres.");
        }

        RotinaSemanal rotina = rotinaRepository.findByIdAndUsuarioId(rotinaId, supervisor.getId())
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        if (!isEntregue(rotina.getStatus())) {
            throw new BusinessException("Enquanto o bloco não foi enviado ao Diretor de Ensino, você pode editar sua rotina livremente sem solicitar aprovação.");
        }

        if (rotina.getStatusEdicao() == StatusEdicao.AGUARDANDO_APROVACAO) {
            throw new BusinessException("Já existe uma solicitação de edição aguardando análise do Diretor de Ensino.");
        }

        if (rotina.getStatusEdicao() == StatusEdicao.LIBERADA) {
            throw new BusinessException("A edição desta rotina já está liberada. Faça os ajustes e confirme.");
        }

        rotina.setStatusEdicao(StatusEdicao.AGUARDANDO_APROVACAO);
        rotina.setMotivoSolicitacaoEdicao(motivo.trim());
        rotina.setMotivoRecusaEdicao(null);

        RotinaSemanal salva = rotinaRepository.save(rotina);

        notificacaoService.notificarDiretores(
            salva,
            TipoNotificacao.SOLICITACAO_EDICAO,
            String.format("%s solicitou permissão individual para editar a rotina da semana de %s (%s). Motivo: \"%s\"",
                supervisor.getNome(),
                salva.getDataInicioSemana().format(DATE_BR),
                salva.getStatus().getLabel(),
                motivo.trim())
        );

        return mapper.toRotinaResponse(salva, blocoJaEnviado(salva));
    }

    @Transactional
    public void aprovarEdicao(UUID rotinaId, Usuario diretor) {
        RotinaSemanal rotina = rotinaRepository.findDetailedById(rotinaId)
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        if (!isEntregue(rotina.getStatus()) || rotina.getStatusEdicao() != StatusEdicao.AGUARDANDO_APROVACAO) {
            throw new BusinessException("Não há solicitação de edição pendente para esta rotina.");
        }

        rotina.setStatusEdicao(StatusEdicao.LIBERADA);
        rotina.setEdicaoAnalisadaPor(diretor);
        rotina.setEdicaoAnalisadaEm(LocalDateTime.now(ZONE_BR));
        rotina.setMotivoRecusaEdicao(null);
        rotinaRepository.save(rotina);

        notificacaoService.notificarUsuario(
            rotina.getUsuario(),
            rotina,
            TipoNotificacao.EDICAO_APROVADA,
            String.format("%s aprovou sua solicitação de edição para a semana de %s. O status original (%s) será mantido.",
                diretor.getNome(),
                rotina.getDataInicioSemana().format(DATE_BR),
                rotina.getStatus().getLabel())
        );
    }

    @Transactional
    public void recusarEdicao(UUID rotinaId, Usuario diretor, String motivoRecusa) {
        RotinaSemanal rotina = rotinaRepository.findDetailedById(rotinaId)
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        if (!isEntregue(rotina.getStatus()) || rotina.getStatusEdicao() != StatusEdicao.AGUARDANDO_APROVACAO) {
            throw new BusinessException("Não há solicitação de edição pendente para esta rotina.");
        }

        String motivoLimpo = motivoRecusa != null && !motivoRecusa.isBlank() ? motivoRecusa.trim() : null;
        rotina.setStatusEdicao(StatusEdicao.RECUSADA);
        rotina.setMotivoRecusaEdicao(motivoLimpo);
        rotina.setEdicaoAnalisadaPor(diretor);
        rotina.setEdicaoAnalisadaEm(LocalDateTime.now(ZONE_BR));
        rotinaRepository.save(rotina);

        String sufixo = motivoLimpo != null ? " Observação: \"" + motivoLimpo + "\"" : "";
        notificacaoService.notificarUsuario(
            rotina.getUsuario(),
            rotina,
            TipoNotificacao.EDICAO_RECUSADA,
            String.format("%s não aprovou a solicitação de edição da semana de %s.%s",
                diretor.getNome(),
                rotina.getDataInicioSemana().format(DATE_BR),
                sufixo)
        );
    }

    @Transactional
    public RotinaResponse concluirEdicao(UUID rotinaId, Usuario supervisor, SalvarRascunhoRequest request) {
        RotinaSemanal rotina = rotinaRepository.findByIdAndUsuarioId(rotinaId, supervisor.getId())
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        if (!isEntregue(rotina.getStatus())) {
            throw new BusinessException("Esta rotina ainda não foi entregue à Diretoria.");
        }

        if (rotina.getStatusEdicao() != StatusEdicao.LIBERADA) {
            throw new BusinessException("A edição desta rotina precisa ser aprovada pelo Diretor de Ensino.");
        }

        validarDuplicidadeTurnos(request.itens());
        if (request.itens().size() < TOTAL_TURNOS_SEMANA) {
            throw new BusinessException("Mantenha todos os 10 turnos preenchidos para concluir a edição.");
        }

        List<ItemRotaResponse> itensAntigosDto = rotina.getItens().stream()
            .sorted(Comparator.comparing(ItemRota::getDataAtividade).thenComparing(ItemRota::getTurno))
            .map(mapper::toItemRotaResponse)
            .toList();

        List<ItemRota> novosItensEntidade = request.itens().stream()
            .map(req -> converterParaEntidade(req, rotina))
            .toList();

        List<ItemRotaResponse> itensNovosDto = novosItensEntidade.stream()
            .sorted(Comparator.comparing(ItemRota::getDataAtividade).thenComparing(ItemRota::getTurno))
            .map(mapper::toItemRotaResponse)
            .toList();

        List<AlteracaoCampoDto> alteracoes = calcularAlteracoes(itensAntigosDto, itensNovosDto);
        if (alteracoes.isEmpty()) {
            throw new BusinessException("Faça pelo menos uma alteração nos turnos antes de confirmar a edição.");
        }

        LocalDateTime agora = LocalDateTime.now(ZONE_BR);
        int versaoArquivada = rotina.getVersaoAtual() != null ? rotina.getVersaoAtual() : 1;
        String aprovadorNome = rotina.getEdicaoAnalisadaPor() != null
            ? rotina.getEdicaoAnalisadaPor().getNome()
            : "Diretoria de Ensino";

        RotinaVersao versao = RotinaVersao.builder()
            .rotina(rotina)
            .numeroVersao(versaoArquivada)
            .statusNoMomento(rotina.getStatus())
            .motivoEdicao(rotina.getMotivoSolicitacaoEdicao())
            .alteradoPorNome(supervisor.getNome())
            .aprovadoPorNome(aprovadorNome)
            .itensJson(serializarJson(itensAntigosDto))
            .alteracoesJson(serializarJson(alteracoes))
            .criadoEm(agora)
            .build();
        rotinaVersaoRepository.save(versao);

        rotina.getItens().clear();
        rotinaRepository.saveAndFlush(rotina);
        rotina.adicionarItens(novosItensEntidade);

        rotina.setEditada(true);
        rotina.setVersaoAtual(versaoArquivada + 1);
        rotina.setUltimaEdicaoEm(agora);
        rotina.setStatusEdicao(StatusEdicao.NENHUMA);

        RotinaSemanal salva = rotinaRepository.save(rotina);

        notificacaoService.notificarDiretores(
            salva,
            TipoNotificacao.ROTINA_EDITADA,
            String.format("%s concluiu a edição da rotina da semana de %s (v%d · %s · %d alteração(ões)).",
                supervisor.getNome(),
                salva.getDataInicioSemana().format(DATE_BR),
                salva.getVersaoAtual(),
                salva.getStatus().getLabel(),
                alteracoes.size())
        );

        return mapper.toRotinaResponse(salva, blocoJaEnviado(salva));
    }

    @Transactional(readOnly = true)
    public List<RotinaVersaoResponse> listarVersoes(UUID rotinaId, Usuario solicitante) {
        RotinaSemanal rotina = rotinaRepository.findDetailedById(rotinaId)
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        validarAcessoLeitura(rotina, solicitante);

        return rotinaVersaoRepository.findByRotinaIdOrderByNumeroVersaoDesc(rotinaId).stream()
            .map(v -> new RotinaVersaoResponse(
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
            ))
            .toList();
    }

    // =========================================================================
    // MÉTODOS AUXILIARES
    // =========================================================================

    private boolean isEntregue(StatusRotina status) {
        return status == StatusRotina.ENTREGUE_NO_PRAZO || status == StatusRotina.ENTREGUE_FORA_DO_PRAZO;
    }

    private boolean blocoJaEnviado(RotinaSemanal rotina) {
        Coordenacao c = rotina.getUsuario().getCoordenacao();
        if (c == null) return false;
        return envioCoordenacaoRepository.existsByCoordenacaoIdAndDataInicioSemana(
            c.getId(), rotina.getDataInicioSemana()
        );
    }

    private void notificarCoordenadorSeExistir(RotinaSemanal rotina, Coordenacao coord, Usuario remetente, String mensagem) {
        if (coord == null) return;
        Coordenacao detalhada = coordenacaoRepository.findDetailedById(coord.getId()).orElse(null);
        if (detalhada == null || detalhada.getCoordenador() == null) return;
        Usuario coordenador = detalhada.getCoordenador();
        if (coordenador.getId().equals(remetente.getId())) return;
        notificacaoService.notificarUsuario(
            coordenador,
            rotina,
            TipoNotificacao.ROTINA_ENVIADA_COORDENACAO,
            mensagem
        );
    }

    private void validarAcessoLeitura(RotinaSemanal rotina, Usuario solicitante) {
        if (solicitante.isGestorDiretoria()) return;
        if (rotina.getUsuario().getId().equals(solicitante.getId())) return;

        if (solicitante.isCoordenador()
            && solicitante.getCoordenacao() != null
            && rotina.getUsuario().getCoordenacao() != null
            && solicitante.getCoordenacao().getId().equals(rotina.getUsuario().getCoordenacao().getId())) {
            return;
        }

        throw new AccessDeniedException("Você não tem permissão para visualizar esta rotina.");
    }

    private void validarEAnexarPdf(RotinaSemanal rotina, MultipartFile arquivo) {
        if (arquivo.getSize() > MAX_PDF_BYTES) {
            throw new BusinessException("O arquivo PDF excede o limite máximo de 5 MB.");
        }
        String original = arquivo.getOriginalFilename() != null ? arquivo.getOriginalFilename().trim() : "";
        if (!original.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            throw new BusinessException("Somente arquivos no formato PDF (.pdf) são aceitos.");
        }
        try {
            byte[] bytes = arquivo.getBytes();
            if (bytes.length < 5
                || bytes[0] != '%' || bytes[1] != 'P' || bytes[2] != 'D' || bytes[3] != 'F' || bytes[4] != '-') {
                throw new BusinessException("O arquivo enviado não é um documento PDF válido.");
            }
            String nomeSeguro = original.replaceAll("[^a-zA-Z0-9._\\- ]", "_");
            rotina.setJustificativaPdfNome(nomeSeguro);
            rotina.setJustificativaPdfTamanho((long) bytes.length);
            rotina.setJustificativaPdfDados(bytes);
        } catch (IOException e) {
            throw new BusinessException("Falha ao ler o arquivo PDF enviado.");
        }
    }

    private List<AlteracaoCampoDto> calcularAlteracoes(
        List<ItemRotaResponse> antigos,
        List<ItemRotaResponse> novos
    ) {
        Map<String, ItemRotaResponse> mapaAntigo = antigos.stream()
            .collect(Collectors.toMap(
                i -> i.diaSemana().name() + "_" + i.turno().name(),
                i -> i,
                (a, b) -> a
            ));

        List<AlteracaoCampoDto> diffs = new ArrayList<>();
        for (ItemRotaResponse novo : novos) {
            String chave = novo.diaSemana().name() + "_" + novo.turno().name();
            ItemRotaResponse antigo = mapaAntigo.get(chave);
            if (antigo == null) {
                diffs.add(new AlteracaoCampoDto(
                    novo.diaSemana().name(), novo.turno().name(), "Turno", "—", novo.localDescricao()
                ));
                continue;
            }
            comparar(diffs, novo, "Ação", antigo.acao().name(), novo.acao().name());
            comparar(diffs, novo, "Local", antigo.localDescricao(), novo.localDescricao());
            comparar(diffs, novo, "Deslocamento", antigo.deslocamento().name(), novo.deslocamento().name());
            comparar(diffs, novo, "Descrição", antigo.descricao(), novo.descricao());
        }
        return diffs;
    }

    private void comparar(
        List<AlteracaoCampoDto> diffs,
        ItemRotaResponse ref,
        String campo,
        String antes,
        String depois
    ) {
        String a = antes != null ? antes.trim() : "";
        String d = depois != null ? depois.trim() : "";
        if (!a.equals(d)) {
            diffs.add(new AlteracaoCampoDto(ref.diaSemana().name(), ref.turno().name(), campo, a, d));
        }
    }

    private String serializarJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            throw new RuntimeException("Erro ao serializar histórico da rotina.", e);
        }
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

    private RotinaSemanal criarNovoRascunho(Usuario usuario, LocalDate segundaFeira) {
        LocalDateTime prazoInterno = (usuario.getCoordenacao() != null && !usuario.isCoordenador())
            ? usuario.getCoordenacao().calcularPrazoInterno(segundaFeira)
            : null;

        RotinaSemanal nova = RotinaSemanal.builder()
            .usuario(usuario)
            .dataInicioSemana(segundaFeira)
            .prazoLimite(configuracaoPrazoService.calcularPrazoLimite(segundaFeira))
            .prazoInternoLimite(prazoInterno)
            .atrasoPrazoInterno(false)
            .status(StatusRotina.RASCUNHO)
            .editada(false)
            .versaoAtual(1)
            .statusEdicao(StatusEdicao.NENHUMA)
            .build();

        return rotinaRepository.save(nova);
    }

    private void validarDuplicidadeTurnos(List<ItemRotaRequest> itens) {
        Set<String> chaves = new HashSet<>();
        for (ItemRotaRequest item : itens) {
            String chave = item.diaSemana().name() + "_" + item.turno().name();
            if (!chaves.add(chave)) {
                throw new BusinessException("Turno duplicado encontrado: " + item.diaSemana() + " - " + item.turno());
            }
        }
    }

    private ItemRota converterParaEntidade(ItemRotaRequest req, RotinaSemanal rotina) {
        Escola escola = null;
        String localDescricao = req.localDescricao().trim();

        if (req.escolaId() != null) {
            escola = escolaRepository.findById(req.escolaId())
                .orElseThrow(() -> new EntityNotFoundException("Escola informada não encontrada."));
            if (localDescricao.isBlank()) {
                localDescricao = escola.getNome();
            }
        }

        return ItemRota.builder()
            .rotina(rotina)
            .diaSemana(req.diaSemana())
            .dataAtividade(req.dataAtividade())
            .turno(req.turno())
            .acao(req.acao())
            .escola(escola)
            .localDescricao(localDescricao)
            .deslocamento(req.deslocamento())
            .descricao(req.descricao().trim())
            .build();
    }
}
