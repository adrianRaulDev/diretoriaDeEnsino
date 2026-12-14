package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.Notificacao;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.entity.SolicitacaoRecuperacaoSenha;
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
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class NotificacaoService {

    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");

    private final NotificacaoRepository notificacaoRepository;
    private final UsuarioRepository usuarioRepository;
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
    }

    @Transactional
    public void notificarAdminsRecuperacaoSenha(SolicitacaoRecuperacaoSenha solicitacao) {
        List<Usuario> admins = usuarioRepository.findByPerfilAndAtivoTrue(Perfil.ADMIN);
        if (admins.isEmpty()) return;

        Usuario u = solicitacao.getUsuario();
        String obs = solicitacao.getObservacao() != null && !solicitacao.getObservacao().isBlank()
            ? " — Obs.: \"" + solicitacao.getObservacao() + "\""
            : "";
        String msg = String.format(
            "%s (%s) solicitou recuperação de senha. Ao aprovar, a senha será redefinida para 12345678.%s",
            u.getNome(), u.getEmail(), obs
        );

        LocalDateTime agora = LocalDateTime.now(ZONE_BR);
        List<Notificacao> notificacoes = admins.stream()
            .map(admin -> Notificacao.builder()
                .destinatario(admin)
                .recuperacaoSenhaId(solicitacao.getId())
                .tipo(TipoNotificacao.SOLICITACAO_RECUPERACAO_SENHA)
                .mensagem(msg)
                .lida(false)
                .criadoEm(agora)
                .build())
            .toList();

        notificacaoRepository.saveAll(notificacoes);
    }

    @Transactional
    public void marcarLidasPorRecuperacao(UUID recuperacaoId) {
        notificacaoRepository.marcarLidasPorRecuperacao(recuperacaoId);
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
