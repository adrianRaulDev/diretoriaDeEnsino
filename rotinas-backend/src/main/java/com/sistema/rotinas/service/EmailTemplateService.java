package com.sistema.rotinas.service;

import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

@Service
public class EmailTemplateService {

    public String templateTeste(String appUrl) {
        String corpo = """
            <p style="margin:0 0 12px;">Este é um e-mail de teste disparado a partir do <strong>Painel Administrativo</strong> do Sistema de Rotinas Semanais.</p>
            <p style="margin:0;">Se você recebeu esta mensagem, a configuração SMTP está operacional e pronta para notificar Diretores e Supervisores.</p>
            """;
        return layout("Teste de Configuração SMTP", "SMTP Operacional", "#15803d", corpo, "Abrir Sistema", appUrl);
    }

    public String templateContaAprovada(String nome, String email, String perfil, String appUrl) {
        String corpo = String.format("""
            <p style="margin:0 0 12px;">Olá, <strong>%s</strong>!</p>
            <p style="margin:0 0 14px;">Sua solicitação de acesso ao <strong>Sistema de Rotinas Semanais</strong> foi <strong>aprovada</strong>.</p>
            <div style="background:#f1f5f9;border-radius:8px;padding:12px 14px;margin:0 0 16px;font-size:14px;">
              <div><strong>E-mail de acesso:</strong> %s</div>
              <div><strong>Perfil:</strong> %s</div>
            </div>
            <p style="margin:0;">Utilize a senha definida no momento da solicitação para entrar no sistema.</p>
            """, esc(nome), esc(email), esc(perfil));
        return layout("Acesso Aprovado", "Conta Ativada", "#15803d", corpo, "Acessar o Sistema", appUrl);
    }

    public String templateContaRecusada(String nome, String motivo) {
        String motivoHtml = (motivo != null && !motivo.isBlank())
            ? "<div style=\"background:#fff7ed;border-left:4px solid #ea580c;padding:10px 14px;border-radius:6px;margin:12px 0;\"><strong>Motivo informado:</strong> " + esc(motivo) + "</div>"
            : "";
        String corpo = String.format("""
            <p style="margin:0 0 12px;">Olá, <strong>%s</strong>.</p>
            <p style="margin:0 0 8px;">Sua solicitação de cadastro no Sistema de Rotinas Semanais não foi aprovada no momento.</p>
            %s
            <p style="margin:12px 0 0;color:#64748b;font-size:13px;">Em caso de dúvida, entre em contato com a Diretoria de Ensino ou coordenação responsável.</p>
            """, esc(nome), motivoHtml);
        return layout("Solicitação de Acesso", "Não Aprovada", "#ea580c", corpo, null, null);
    }

    public String templateRotinaEnviada(String diretorNome, String supervisorNome, String semanaBr, String statusLabel, String appUrl) {
        boolean atrasada = statusLabel.toLowerCase().contains("fora");
        String cor = atrasada ? "#ea580c" : "#15803d";
        String corpo = String.format("""
            <p style="margin:0 0 12px;">Olá, <strong>%s</strong>.</p>
            <p style="margin:0 0 14px;"><strong>%s</strong> enviou a rotina semanal referente à semana iniciada em <strong>%s</strong>.</p>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;font-size:14px;">
              <strong>Situação da entrega:</strong> <span style="color:%s;font-weight:700;">%s</span>
            </div>
            """, esc(diretorNome), esc(supervisorNome), esc(semanaBr), cor, esc(statusLabel));
        return layout("Nova Rotina Enviada", statusLabel, cor, corpo, "Ver no Dashboard", appUrl);
    }

    public String templateSolicitacaoReabertura(String diretorNome, String supervisorNome, String semanaBr, String justificativa, String appUrl) {
        String corpo = String.format("""
            <p style="margin:0 0 12px;">Olá, <strong>%s</strong>.</p>
            <p style="margin:0 0 12px;"><strong>%s</strong> solicitou a liberação para envio em atraso da rotina da semana de <strong>%s</strong>.</p>
            <div style="background:#fefce8;border-left:4px solid #ca8a04;padding:12px 14px;border-radius:6px;margin:0 0 14px;">
              <strong>Justificativa:</strong><br/>%s
            </div>
            <p style="margin:0;">Acesse a aba Solicitações para verificar eventuais anexos PDF e autorizar o envio em atraso.</p>
            """, esc(diretorNome), esc(supervisorNome), esc(semanaBr), esc(justificativa));
        return layout("Solicitação de Envio em Atraso", "Ação Necessária", "#ca8a04", corpo, "Analisar Solicitação", appUrl);
    }

    public String templateReaberturaLiberada(String supervisorNome, String diretorNome, String semanaBr, String appUrl) {
        String corpo = String.format("""
            <p style="margin:0 0 12px;">Olá, <strong>%s</strong>!</p>
            <p style="margin:0 0 12px;"><strong>%s</strong> liberou o envio em atraso da sua rotina referente à semana de <strong>%s</strong>.</p>
            <p style="margin:0;color:#475569;">Conclua o preenchimento dos 10 turnos e clique em <strong>Enviar com Atraso</strong>. A entrega ficará registrada como fora do prazo.</p>
            """, esc(supervisorNome), esc(diretorNome), esc(semanaBr));
        return layout("Envio em Atraso Liberado", "Liberado", "#1b4985", corpo, "Abrir Minha Rotina", appUrl);
    }

    public String templateSolicitacaoEdicao(String diretorNome, String supervisorNome, String semanaBr, String statusAtual, String motivo, String appUrl) {
        String corpo = String.format("""
            <p style="margin:0 0 12px;">Olá, <strong>%s</strong>.</p>
            <p style="margin:0 0 12px;"><strong>%s</strong> solicitou permissão para <strong>editar a rotina já enviada</strong> da semana de <strong>%s</strong> (%s).</p>
            <div style="background:#eff6ff;border-left:4px solid #1b4985;padding:12px 14px;border-radius:6px;margin:0 0 14px;">
              <strong>Motivo informado:</strong><br/>%s
            </div>
            <p style="margin:0;">A aprovação preserva o status original da entrega (%s) e registra o histórico completo das versões.</p>
            """, esc(diretorNome), esc(supervisorNome), esc(semanaBr), esc(statusAtual), esc(motivo), esc(statusAtual));
        return layout("Solicitação de Edição de Rotina", "Aprovação Pendente", "#1b4985", corpo, "Analisar no Portal", appUrl);
    }

    public String templateEdicaoAprovada(String supervisorNome, String diretorNome, String semanaBr, String appUrl) {
        String corpo = String.format("""
            <p style="margin:0 0 12px;">Olá, <strong>%s</strong>!</p>
            <p style="margin:0 0 12px;"><strong>%s</strong> aprovou sua solicitação de edição para a rotina da semana de <strong>%s</strong>.</p>
            <p style="margin:0;color:#475569;">Acesse <strong>Minha Rotina</strong>, realize os ajustes necessários e clique em <strong>Confirmar Edição</strong>. A versão anterior será arquivada automaticamente e o status original de entrega será mantido.</p>
            """, esc(supervisorNome), esc(diretorNome), esc(semanaBr));
        return layout("Edição de Rotina Aprovada", "Aprovada", "#15803d", corpo, "Editar Minha Rotina", appUrl);
    }

    public String templateEdicaoRecusada(String supervisorNome, String diretorNome, String semanaBr, String motivoRecusa, String appUrl) {
        String motivoHtml = (motivoRecusa != null && !motivoRecusa.isBlank())
            ? "<div style=\"background:#fff7ed;border-left:4px solid #ea580c;padding:10px 14px;border-radius:6px;margin:12px 0;\"><strong>Observação da Diretoria:</strong> " + esc(motivoRecusa) + "</div>"
            : "";
        String corpo = String.format("""
            <p style="margin:0 0 12px;">Olá, <strong>%s</strong>.</p>
            <p style="margin:0 0 8px;"><strong>%s</strong> não aprovou a solicitação de edição da rotina da semana de <strong>%s</strong>.</p>
            %s
            <p style="margin:12px 0 0;color:#64748b;font-size:13px;">A versão já enviada permanece vigente sem alterações.</p>
            """, esc(supervisorNome), esc(diretorNome), esc(semanaBr), motivoHtml);
        return layout("Solicitação de Edição Recusada", "Recusada", "#ea580c", corpo, "Abrir Portal", appUrl);
    }

    public String templateRotinaEditada(String diretorNome, String supervisorNome, String semanaBr, int versaoAtual, String statusLabel, String appUrl) {
        String corpo = String.format("""
            <p style="margin:0 0 12px;">Olá, <strong>%s</strong>.</p>
            <p style="margin:0 0 14px;"><strong>%s</strong> concluiu a edição da rotina da semana de <strong>%s</strong> (agora na <strong>versão v%d</strong>).</p>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;font-size:14px;">
              <strong>Status preservado:</strong> %s · <strong>Tag:</strong> Editada
            </div>
            """, esc(diretorNome), esc(supervisorNome), esc(semanaBr), versaoAtual, esc(statusLabel));
        return layout("Rotina Editada", "Editada · v" + versaoAtual, "#1b4985", corpo, "Ver Histórico no Dashboard", appUrl);
    }

    private String layout(String titulo, String badge, String badgeColor, String corpoHtml, String ctaLabel, String ctaUrl) {
        String botao = (ctaLabel != null && ctaUrl != null && !ctaUrl.isBlank())
            ? String.format("""
                <div style="margin-top:22px;">
                  <a href="%s" style="display:inline-block;background:#1b4985;color:#ffffff;text-decoration:none;font-weight:600;padding:11px 20px;border-radius:8px;font-size:14px;">%s</a>
                </div>
                """, esc(ctaUrl), esc(ctaLabel))
            : "";

        return String.format("""
            <!DOCTYPE html>
            <html lang="pt-BR">
            <body style="margin:0;padding:24px;background:#f4f6fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
              <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
                <div style="background:#0c2340;padding:20px 24px;color:#ffffff;">
                  <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#93c5fd;font-weight:700;">Diretoria de Ensino</div>
                  <div style="font-size:20px;font-weight:700;margin-top:4px;">%s</div>
                  <span style="display:inline-block;margin-top:10px;background:%s;color:#ffffff;font-size:12px;font-weight:600;padding:4px 10px;border-radius:999px;">%s</span>
                </div>
                <div style="padding:24px;font-size:15px;line-height:1.55;">
                  %s
                  %s
                </div>
                <div style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
                  Mensagem automática — Sistema de Gestão de Rotinas Semanais.
                </div>
              </div>
            </body>
            </html>
            """, esc(titulo), badgeColor, esc(badge), corpoHtml, botao);
    }

    private String esc(String value) {
        return value == null ? "" : HtmlUtils.htmlEscape(value);
    }
}
