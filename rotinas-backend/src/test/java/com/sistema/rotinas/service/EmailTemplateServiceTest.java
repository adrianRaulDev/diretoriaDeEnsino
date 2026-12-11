package com.sistema.rotinas.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class EmailTemplateServiceTest {

    private final EmailTemplateService service = new EmailTemplateService();

    @Test
    @DisplayName("Deve escapar HTML malicioso na justificativa de reabertura")
    void deveEscaparHtmlNaJustificativa() {
        String html = service.templateSolicitacaoReabertura(
            "Diretora Ana",
            "João",
            "07/12/2026",
            "<script>alert('xss')</script> Sem sinal",
            "https://diretoria-de-ensino-v2.vercel.app"
        );

        assertThat(html).doesNotContain("<script>");
        assertThat(html).contains("&lt;script&gt;");
        assertThat(html).contains("https://diretoria-de-ensino-v2.vercel.app");
    }

    @Test
    @DisplayName("Deve gerar template de conta aprovada com link e perfil")
    void deveGerarTemplateContaAprovada() {
        String html = service.templateContaAprovada(
            "Maria Silva",
            "maria@edu.br",
            "SUPERVISOR",
            "https://diretoria-de-ensino-v2.vercel.app"
        );

        assertThat(html).contains("Maria Silva", "maria@edu.br", "SUPERVISOR", "Acessar o Sistema");
    }
}
