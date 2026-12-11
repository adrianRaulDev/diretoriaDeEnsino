package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.MailSettings;
import com.sistema.rotinas.dto.admin.MailSettingsResponse;
import com.sistema.rotinas.dto.admin.UpdateMailSettingsRequest;
import com.sistema.rotinas.exception.BusinessException;
import com.sistema.rotinas.repository.MailSettingsRepository;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Properties;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailService {

    private static final int CONFIG_ID = 1;
    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");

    private final MailSettingsRepository mailSettingsRepository;
    private final EmailTemplateService templateService;

    @Value("${app.public-url:http://localhost:4200}")
    private String defaultAppUrl;

    @Transactional(readOnly = true)
    public MailSettingsResponse obterConfiguracao() {
        return toResponse(buscarOuPadrao());
    }

    @Transactional
    public MailSettingsResponse atualizarConfiguracao(UpdateMailSettingsRequest req) {
        MailSettings cfg = buscarOuPadrao();
        cfg.setAtivo(Boolean.TRUE.equals(req.ativo()));
        cfg.setHost(limpar(req.host()));
        cfg.setPorta(req.porta());
        cfg.setUsuario(limpar(req.usuario()));
        if (req.senha() != null && !req.senha().isBlank()) {
            cfg.setSenha(req.senha());
        }
        cfg.setRemetenteEmail(limpar(req.remetenteEmail()));
        cfg.setRemetenteNome(req.remetenteNome().trim());
        cfg.setUsarTls(Boolean.TRUE.equals(req.usarTls()));
        cfg.setUsarSsl(Boolean.TRUE.equals(req.usarSsl()));
        cfg.setAppUrl(limpar(req.appUrl()));
        cfg.setAtualizadoEm(LocalDateTime.now(ZONE_BR));

        return toResponse(mailSettingsRepository.save(cfg));
    }

    public void enviarTeste(String destinatario) {
        MailSettings cfg = buscarOuPadrao();
        if (!Boolean.TRUE.equals(cfg.getAtivo())) {
            throw new BusinessException("Ative o envio SMTP e salve a configuração antes de testar.");
        }
        String html = templateService.templateTeste(resolverAppUrl(cfg));
        dispararSincrono(cfg, destinatario, "[Rotinas] Teste de Configuração SMTP", html);
    }

    @Async
    public void enviarHtmlAssincrono(String destinatario, String assunto, String html) {
        try {
            MailSettings cfg = buscarOuPadrao();
            if (!Boolean.TRUE.equals(cfg.getAtivo())) {
                return;
            }
            if (cfg.getHost() == null || cfg.getHost().isBlank() || destinatario == null || destinatario.isBlank()) {
                return;
            }
            dispararSincrono(cfg, destinatario, assunto, html);
        } catch (Exception e) {
            log.warn("Falha ao enviar e-mail assíncrono para {}: {}", destinatario, e.getMessage());
        }
    }

    public String resolverAppUrlAtual() {
        return resolverAppUrl(buscarOuPadrao());
    }

    private String resolverAppUrl(MailSettings cfg) {
        if (cfg.getAppUrl() != null && !cfg.getAppUrl().isBlank()) {
            return cfg.getAppUrl();
        }
        return defaultAppUrl.split(",")[0].trim();
    }

    private void dispararSincrono(MailSettings cfg, String destinatario, String assunto, String html) {
        if (cfg.getHost() == null || cfg.getHost().isBlank()) {
            throw new BusinessException("Host SMTP não configurado.");
        }

        try {
            JavaMailSenderImpl sender = new JavaMailSenderImpl();
            sender.setHost(cfg.getHost());
            sender.setPort(cfg.getPorta());
            if (cfg.getUsuario() != null && !cfg.getUsuario().isBlank()) {
                sender.setUsername(cfg.getUsuario());
            }
            if (cfg.getSenha() != null && !cfg.getSenha().isBlank()) {
                sender.setPassword(cfg.getSenha());
            }

            Properties props = sender.getJavaMailProperties();
            props.put("mail.transport.protocol", "smtp");
            props.put("mail.smtp.auth", cfg.getUsuario() != null && !cfg.getUsuario().isBlank());
            props.put("mail.smtp.starttls.enable", Boolean.TRUE.equals(cfg.getUsarTls()));
            props.put("mail.smtp.ssl.enable", Boolean.TRUE.equals(cfg.getUsarSsl()));
            props.put("mail.smtp.connectiontimeout", "8000");
            props.put("mail.smtp.timeout", "8000");
            props.put("mail.smtp.writetimeout", "8000");

            MimeMessage message = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());

            String fromEmail = (cfg.getRemetenteEmail() != null && !cfg.getRemetenteEmail().isBlank())
                ? cfg.getRemetenteEmail()
                : cfg.getUsuario();
            if (fromEmail == null || fromEmail.isBlank()) {
                throw new BusinessException("Informe o e-mail remetente ou usuário SMTP.");
            }

            helper.setFrom(new InternetAddress(fromEmail, cfg.getRemetenteNome(), StandardCharsets.UTF_8.name()));
            helper.setTo(destinatario.trim());
            helper.setSubject(assunto);
            helper.setText(html, true);

            sender.send(message);
            log.info("E-mail enviado com sucesso para {} ({})", destinatario, assunto);
        } catch (BusinessException be) {
            throw be;
        } catch (Exception e) {
            throw new BusinessException("Erro ao enviar e-mail via SMTP: " + e.getMessage());
        }
    }

    private MailSettings buscarOuPadrao() {
        return mailSettingsRepository.findById(CONFIG_ID)
            .orElseGet(() -> MailSettings.builder()
                .id(CONFIG_ID)
                .ativo(false)
                .porta(587)
                .remetenteNome("Sistema de Rotinas")
                .usarTls(true)
                .usarSsl(false)
                .build());
    }

    private MailSettingsResponse toResponse(MailSettings cfg) {
        return new MailSettingsResponse(
            cfg.getAtivo(),
            cfg.getHost(),
            cfg.getPorta(),
            cfg.getUsuario(),
            cfg.getSenha() != null && !cfg.getSenha().isBlank(),
            cfg.getRemetenteEmail(),
            cfg.getRemetenteNome(),
            cfg.getUsarTls(),
            cfg.getUsarSsl(),
            cfg.getAppUrl(),
            cfg.getAtualizadoEm()
        );
    }

    private String limpar(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}
