package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.*;
import com.sistema.rotinas.domain.enums.*;
import com.sistema.rotinas.dto.admin.EscolaResponse;
import com.sistema.rotinas.dto.rotina.ItemRotaRequest;
import com.sistema.rotinas.dto.rotina.RotinaResponse;
import com.sistema.rotinas.dto.rotina.SalvarRascunhoRequest;
import com.sistema.rotinas.exception.BusinessException;
import com.sistema.rotinas.exception.PrazoExpiradoException;
import com.sistema.rotinas.mapper.DomainMapper;
import com.sistema.rotinas.repository.EscolaRepository;
import com.sistema.rotinas.repository.RotinaSemanalRepository;
import com.sistema.rotinas.repository.UsuarioRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

@Service
@RequiredArgsConstructor
public class RotinaService {

    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");
    private static final DateTimeFormatter DATE_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final int TOTAL_TURNOS_SEMANA = 10;

    private final RotinaSemanalRepository rotinaRepository;
    private final EscolaRepository escolaRepository;
    private final UsuarioRepository usuarioRepository;
    private final NotificacaoService notificacaoService;
    private final DomainMapper mapper;

    @Value("${app.rotina.prazo-hora-segunda:12}")
    private int prazoHoraSegunda;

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

        return mapper.toRotinaResponse(rotina);
    }

    @Transactional(readOnly = true)
    public RotinaResponse buscarDetalhada(UUID rotinaId, Usuario solicitante) {
        RotinaSemanal rotina = rotinaRepository.findDetailedById(rotinaId)
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        if (solicitante.getPerfil() == Perfil.SUPERVISOR
            && !rotina.getUsuario().getId().equals(solicitante.getId())) {
            throw new AccessDeniedException("Você só pode visualizar suas próprias rotinas.");
        }

        return mapper.toRotinaResponse(rotina);
    }

    @Transactional
    public RotinaResponse salvarRascunho(UUID rotinaId, Usuario supervisor, SalvarRascunhoRequest request) {
        RotinaSemanal rotina = rotinaRepository.findByIdAndUsuarioId(rotinaId, supervisor.getId())
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        if (rotina.getStatus() != StatusRotina.RASCUNHO
            && rotina.getStatus() != StatusRotina.LIBERADO_ATRASO) {
            throw new BusinessException("Esta rotina não pode mais ser editada no status atual: "
                + rotina.getStatus().getLabel());
        }

        validarDuplicidadeTurnos(request.itens());

        // Limpa e faz flush antes de inserir para evitar conflito na constraint uk_rotina_dia_turno
        rotina.getItens().clear();
        rotinaRepository.saveAndFlush(rotina);

        List<ItemRota> novosItens = request.itens().stream()
            .map(req -> converterParaEntidade(req, rotina))
            .toList();

        rotina.adicionarItens(novosItens);
        RotinaSemanal salva = rotinaRepository.save(rotina);

        return mapper.toRotinaResponse(salva);
    }

    @Transactional
    public RotinaResponse enviarRotina(UUID rotinaId, Usuario supervisor) {
        RotinaSemanal rotina = rotinaRepository.findByIdAndUsuarioId(rotinaId, supervisor.getId())
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        if (rotina.getStatus() == StatusRotina.ENTREGUE_NO_PRAZO
            || rotina.getStatus() == StatusRotina.ENTREGUE_FORA_DO_PRAZO) {
            throw new BusinessException("Esta rotina já foi enviada.");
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
        boolean prazoExpirado = agora.isAfter(rotina.getPrazoLimite());

        if (prazoExpirado && rotina.getStatus() != StatusRotina.LIBERADO_ATRASO) {
            throw new PrazoExpiradoException(
                "O prazo de entrega expirou em " + rotina.getPrazoLimite().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"))
                + ". Solicite a reabertura ao Diretor de Ensino."
            );
        }

        StatusRotina statusFinal = rotina.getStatus() == StatusRotina.LIBERADO_ATRASO
            ? StatusRotina.ENTREGUE_FORA_DO_PRAZO
            : StatusRotina.ENTREGUE_NO_PRAZO;

        rotina.setStatus(statusFinal);
        rotina.setDataEnvio(agora);

        RotinaSemanal salva = rotinaRepository.save(rotina);

        notificacaoService.notificarDiretores(
            salva,
            TipoNotificacao.ROTINA_ENVIADA,
            String.format("%s enviou a rotina da semana de %s (%s).",
                supervisor.getNome(),
                salva.getDataInicioSemana().format(DATE_BR),
                statusFinal.getLabel())
        );

        return mapper.toRotinaResponse(salva);
    }

    @Transactional
    public void solicitarReabertura(UUID rotinaId, Usuario supervisor, String justificativa) {
        RotinaSemanal rotina = rotinaRepository.findByIdAndUsuarioId(rotinaId, supervisor.getId())
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        if (rotina.getStatus() == StatusRotina.ENTREGUE_NO_PRAZO
            || rotina.getStatus() == StatusRotina.ENTREGUE_FORA_DO_PRAZO) {
            throw new BusinessException("Esta rotina já foi entregue.");
        }

        rotina.setStatus(StatusRotina.AGUARDANDO_LIBERACAO);
        rotina.setJustificativaAtraso(justificativa.trim());
        rotinaRepository.save(rotina);

        notificacaoService.notificarDiretores(
            rotina,
            TipoNotificacao.SOLICITACAO_REABERTURA,
            String.format("%s solicitou reabertura da semana de %s. Justificativa: \"%s\"",
                supervisor.getNome(),
                rotina.getDataInicioSemana().format(DATE_BR),
                justificativa.trim())
        );
    }

    @Transactional
    public void liberarEnvioEmAtraso(UUID rotinaId, Usuario diretor) {
        RotinaSemanal rotina = rotinaRepository.findDetailedById(rotinaId)
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));

        if (rotina.getStatus() == StatusRotina.ENTREGUE_NO_PRAZO
            || rotina.getStatus() == StatusRotina.ENTREGUE_FORA_DO_PRAZO) {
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
            String.format("Seu envio da semana de %s foi liberado por %s. A entrega será registrada com atraso.",
                rotina.getDataInicioSemana().format(DATE_BR),
                diretor.getNome())
        );
    }

    private RotinaSemanal criarNovoRascunho(Usuario usuario, LocalDate segundaFeira) {
        RotinaSemanal nova = RotinaSemanal.builder()
            .usuario(usuario)
            .dataInicioSemana(segundaFeira)
            .prazoLimite(segundaFeira.atTime(prazoHoraSegunda, 0))
            .status(StatusRotina.RASCUNHO)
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
