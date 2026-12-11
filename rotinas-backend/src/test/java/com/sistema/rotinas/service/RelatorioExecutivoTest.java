package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.ItemRota;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.*;
import com.sistema.rotinas.dto.relatorio.RelatorioContexto;
import com.sistema.rotinas.dto.rotina.AlteracaoCampoDto;
import com.sistema.rotinas.dto.rotina.RotinaVersaoResponse;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class RelatorioExecutivoTest {

    private final RelatorioExcelService excelService = new RelatorioExcelService();
    private final RelatorioPdfService pdfService = new RelatorioPdfService();

    @Test
    @DisplayName("Deve gerar Excel executivo com 4 abas (Resumo, Detalhadas, Visitas e Histórico) e PDF válido")
    void deveGerarExcelMultiAbasEPdfInstitucional() throws Exception {
        Usuario sup = Usuario.builder()
            .id(UUID.randomUUID())
            .nome("Ana Paula Ribeiro")
            .funcao(Funcao.SUPERVISOR)
            .divisao("Anos Iniciais")
            .build();

        LocalDate inicio = LocalDate.of(2026, 12, 7);
        UUID rotinaId = UUID.randomUUID();

        RotinaSemanal rotina = RotinaSemanal.builder()
            .id(rotinaId)
            .usuario(sup)
            .dataInicioSemana(inicio)
            .status(StatusRotina.ENTREGUE_NO_PRAZO)
            .dataEnvio(LocalDateTime.of(2026, 12, 7, 9, 15))
            .editada(true)
            .versaoAtual(2)
            .itens(new ArrayList<>())
            .build();

        rotina.adicionarItens(List.of(
            ItemRota.builder()
                .diaSemana(DiaSemana.SEGUNDA)
                .dataAtividade(inicio)
                .turno(Turno.MATUTINO)
                .acao(TipoAcao.ACOMPANHAMENTO)
                .localDescricao("U.E. Gomes de Souza")
                .deslocamento(Deslocamento.APLICA)
                .descricao("Acompanhamento pedagógico nas turmas do 3º ano.")
                .build()
        ));

        RotinaVersaoResponse versao = new RotinaVersaoResponse(
            UUID.randomUUID(),
            1,
            StatusRotina.ENTREGUE_NO_PRAZO,
            "Entregue no Prazo",
            "Ajuste de local da visita matutina.",
            "Ana Paula Ribeiro",
            "Profa. Helena",
            LocalDateTime.of(2026, 12, 8, 10, 0),
            List.of(new AlteracaoCampoDto("SEGUNDA", "MATUTINO", "Local", "SEMED", "U.E. Gomes de Souza")),
            List.of()
        );

        RelatorioContexto ctx = new RelatorioContexto(
            "Relatório Consolidado de Rotinas Semanais",
            "Dezembro/2026 (01/12/2026 a 31/12/2026)",
            "Divisão: Anos Iniciais · Com Histórico",
            "Profa. Helena",
            true,
            false,
            Map.of(rotinaId, List.of(versao))
        );

        byte[] xlsx = excelService.gerarRelatorioExecutivo(List.of(rotina), ctx);
        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(xlsx))) {
            assertThat(wb.getNumberOfSheets()).isEqualTo(4);
            assertThat(wb.getSheetName(0)).isEqualTo("Resumo Executivo");
            assertThat(wb.getSheetName(1)).isEqualTo("Rotinas Detalhadas");
            assertThat(wb.getSheetName(2)).isEqualTo("Visitas por Escola");
            assertThat(wb.getSheetName(3)).isEqualTo("Histórico de Edições");
        }

        byte[] pdf = pdfService.gerarRelatorioCompleto(List.of(rotina), ctx);
        assertThat(pdf).isNotEmpty();
        assertThat(new String(pdf, 0, 5)).isEqualTo("%PDF-");
    }
}
