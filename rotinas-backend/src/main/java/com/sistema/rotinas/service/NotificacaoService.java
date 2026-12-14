package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.Notificacao;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.Perfil;
import com.sistema.rotinas.domain.enums.TipoNotificacao;
import com.sistema.rotinas.dto.notificacao.NotificacaoResponse;
import com.sistema.rotinas.mapper.DomainMapper;
import com.sistema.rotinas.repository.NotificacaoRepository;
import com.sistema.rotinas.repository.UsuarioRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class NotificacaoService {

    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");
    private static final DateTimeFormatter DATE_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final NotificacaoRepository notificacaoRepository;
    private final UsuarioRepository usuarioRepository;
    private final EmailService emailService;
    private final EmailTemplateService templateService;
    private final DomainMapper mapper;

    @Transactional
    public void notificarDiretores(RotinaSemanal rotina, TipoNotificacao tipo, String mensagem) {
        List<Usuario> destinatarios = usuarioRepository.findByPerfilInAndAtivoTrue(
            List.of(Perfil.DIRETOR_ENSINO, Perfil.ADMIN)
        );

        LocalDateTime agora = LocalDateTime.now(ZONE_BR);
        List<Notificacao> notificacoes = destinatarios.stream()
            .map(dest -> Notificacao.builder()
                .destinatario(dest)
                .rotina(rotina)
                .tipo(tipo)
                .mensagem(mensagem)
                .lida(false)
                .criadoEm(agora)
                .build())
            .toList();

        notificacaoRepository.saveAll(notificacoes);

        String appUrl = emailService.resolverAppUrlAtual();
        String semanaBr = rotina.getDataInicioSemana().format(DATE_BR);
        String supervisorNome = rotina.getUsuario().getNome();

        for (Usuario dest : destinatarios) {
            if (tipo == TipoNotificacao.ROTINA_ENVIADA) {
                String html = templateService.templateRotinaEnviada(
                    dest.getNome(), supervisorNome, semanaBr, rotina.getStatus().getLabel(), appUrl
                );
                emailService.enviarHtmlAssincrono(dest.getEmail(), "[Rotinas] Nova entrega - " + supervisorNome, html);
            } else if (tipo == TipoNotificacao.SOLICITACAO_REABERTURA) {
                String html = templateService.templateSolicitacaoReabertura(
                    dest.getNome(), supervisorNome, semanaBr, rotina.getJustificativaAtraso(), appUrl
                );
                emailService.enviarHtmlAssincrono(dest.getEmail(), "[Rotinas] Solicitação de envio em atraso - " + supervisorNome, html);
            } else if (tipo == TipoNotificacao.SOLICITACAO_EDICAO) {
                String html = templateService.templateSolicitacaoEdicao(
                    dest.getNome(), supervisorNome, semanaBr, rotina.getStatus().getLabel(), rotina.getMotivoSolicitacaoEdicao(), appUrl
                );
                emailService.enviarHtmlAssincrono(dest.getEmail(), "[Rotinas] Solicitação de edição - " + supervisorNome, html);
            } else if (tipo == TipoNotificacao.BLOCO_COORDENACAO_ENVIADO) {
                String coordNome = rotina.getUsuario().getCoordenacaoNomeSeguro();
                String html = templateService.templateRotinaEnviada(
                    dest.getNome(),
                    "Coordenação " + (coordNome != null ? coordNome : supervisorNome),
                    semanaBr,
                    "Bloco Enviado à Diretoria",
                    appUrl
                );
                emailService.enviarHtmlAssincrono(dest.getEmail(), "[Rotinas] Bloco semanal enviado - " + (coordNome != null ? coordNome : supervisorNome), html);
            } else if (tipo == TipoNotificacao.ROTINA_EDITADA) {
                int versao = rotina.getVersaoAtual() != null ? rotina.getVersaoAtual() : 2;
                String html = templateService.templateRotinaEditada(
                    dest.getNome(), supervisorNome, semanaBr, versao, rotina.getStatus().getLabel(), appUrl
                );
                emailService.enviarHtmlAssincrono(dest.getEmail(), "[Rotinas] Rotina editada (v" + versao + ") - " + supervisorNome, html);
            }
        }
    }

    @Transactional
    public void notificarUsuario(Usuario destinatario, RotinaSemanal rotina, TipoNotificacao tipo, String mensagem) {
        Notificacao notificacao = Notificacao.builder()
            .destinatario(destinatario)
            .rotina(rotina)
            .tipo(tipo)
            .mensagem(mensagem)
            .lida(false)
            .criadoEm(LocalDateTime.now(ZONE_BR))
            .build();

        notificacaoRepository.save(notificacao);

        String appUrl = emailService.resolverAppUrlAtual();
        String semanaBr = rotina.getDataInicioSemana().format(DATE_BR);

        if (tipo == TipoNotificacao.REABERTURA_LIBERADA) {
            String diretorNome = rotina.getLiberadoPor() != null ? rotina.getLiberadoPor().getNome() : "Diretoria de Ensino";
            String html = templateService.templateReaberturaLiberada(destinatario.getNome(), diretorNome, semanaBr, appUrl);
            emailService.enviarHtmlAssincrono(destinatario.getEmail(), "[Rotinas] Envio em atraso liberado", html);
        } else if (tipo == TipoNotificacao.EDICAO_APROVADA) {
            String diretorNome = rotina.getEdicaoAnalisadaPor() != null ? rotina.getEdicaoAnalisadaPor().getNome() : "Diretoria de Ensino";
            String html = templateService.templateEdicaoAprovada(destinatario.getNome(), diretorNome, semanaBr, appUrl);
            emailService.enviarHtmlAssincrono(destinatario.getEmail(), "[Rotinas] Edição de rotina aprovada", html);
        } else if (tipo == TipoNotificacao.EDICAO_RECUSADA) {
            String diretorNome = rotina.getEdicaoAnalisadaPor() != null ? rotina.getEdicaoAnalisadaPor().getNome() : "Diretoria de Ensino";
            String html = templateService.templateEdicaoRecusada(
                destinatario.getNome(), diretorNome, semanaBr, rotina.getMotivoRecusaEdicao(), appUrl
            );
            emailService.enviarHtmlAssincrono(destinatario.getEmail(), "[Rotinas] Solicitação de edição recusada", html);
        }
    }

    @Transactional(readOnly = true)
    public List<NotificacaoResponse> listarPorDestinatario(UUID destinatarioId) {
        return notificacaoRepository.findTop30ByDestinatarioIdOrderByCriadoEmDesc(destinatarioId)
            .stream()
            .map(mapper::toNotificacaoResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public long contarNaoLidas(UUID destinatarioId) {
        return notificacaoRepository.countByDestinatarioIdAndLidaFalse(destinatarioId);
    }

    @Transactional
    public void marcarComoLida(UUID notificacaoId, UUID destinatarioId) {
        Notificacao notificacao = notificacaoRepository
            .findByIdAndDestinatarioId(notificacaoId, destinatarioId)
            .orElseThrow(() -> new EntityNotFoundException("Notificação não encontrada."));

        notificacao.setLida(true);
        notificacaoRepository.save(notificacao);
    }

    @Transactional
    public void marcarTodasComoLidas(UUID destinatarioId) {
        List<Notificacao> lista = notificacaoRepository.findTop30ByDestinatarioIdOrderByCriadoEmDesc(destinatarioId);
        lista.forEach(n -> n.setLida(true));
        notificacaoRepository.saveAll(lista);
    }
}
