package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.ItemRota;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.*;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.xssf.usermodel.XSSFCellStyle;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class RelatorioExcelServiceTest {

    private RelatorioExcelService excelService;

    @BeforeEach
    void setUp() {
        excelService = new RelatorioExcelService();
    }

    @Test
    @DisplayName("Deve gerar planilha com cabeçalho, itens ordenados por data/turno, auto-filtro e destaque de atraso")
    void deveGerarPlanilhaCompletaComOrdenacaoEDestaqueDeAtraso() throws Exception {
        Usuario supervisorNoPrazo = Usuario.builder()
            .id(UUID.randomUUID())
            .nome("Ana Paula")
            .funcao(Funcao.COORDENADOR)
            .build();

        Usuario supervisorAtrasado = Usuario.builder()
            .id(UUID.randomUUID())
            .nome("João Mendes")
            .funcao(Funcao.SUPERVISOR)
            .build();

        LocalDate inicioSemana = LocalDate.of(2026, 12, 7);

        RotinaSemanal rotinaNoPrazo = RotinaSemanal.builder()
            .id(UUID.randomUUID())
            .usuario(supervisorNoPrazo)
            .dataInicioSemana(inicioSemana)
            .status(StatusRotina.ENTREGUE_NO_PRAZO)
            .dataEnvio(LocalDateTime.of(2026, 12, 7, 10, 30))
            .itens(new ArrayList<>())
            .build();
        rotinaNoPrazo.adicionarItens(List.of(
            ItemRota.builder()
                .diaSemana(DiaSemana.SEGUNDA)
                .dataAtividade(inicioSemana)
                .turno(Turno.VESPERTINO)
                .acao(TipoAcao.REUNIAO)
                .localDescricao("SEMED")
                .deslocamento(Deslocamento.NAO_SE_APLICA)
                .descricao("Reunião de alinhamento pedagógico vespertino.")
                .build(),
            ItemRota.builder()
                .diaSemana(DiaSemana.SEGUNDA)
                .dataAtividade(inicioSemana)
                .turno(Turno.MATUTINO)
                .acao(TipoAcao.ACOMPANHAMENTO)
                .localDescricao("U.E. João da Silva")
                .deslocamento(Deslocamento.APLICA)
                .descricao("Visita de acompanhamento matutino na escola.")
                .build()
        ));

        RotinaSemanal rotinaAtrasada = RotinaSemanal.builder()
            .id(UUID.randomUUID())
            .usuario(supervisorAtrasado)
            .dataInicioSemana(inicioSemana)
            .status(StatusRotina.ENTREGUE_FORA_DO_PRAZO)
            .dataEnvio(LocalDateTime.of(2026, 12, 8, 15, 45))
            .itens(new ArrayList<>())
            .build();
        rotinaAtrasada.adicionarItens(List.of(
            ItemRota.builder()
                .diaSemana(DiaSemana.TERCA)
                .dataAtividade(inicioSemana.plusDays(1))
                .turno(Turno.MATUTINO)
                .acao(TipoAcao.FORMACAO)
                .localDescricao("U.E. Mariana Luz")
                .deslocamento(Deslocamento.APLICA)
                .descricao("Oficina de formação continuada para docentes.")
                .build()
        ));

        byte[] bytes = excelService.gerarRelatorioRotinas(
            List.of(rotinaNoPrazo, rotinaAtrasada),
            "Geral 2026-12-07"
        );

        assertThat(bytes).isNotEmpty();

        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            XSSFSheet sheet = wb.getSheet("Geral 2026-12-07");
            assertThat(sheet).isNotNull();
            assertThat(sheet.getLastRowNum()).isEqualTo(3);

            Row header = sheet.getRow(0);
            assertThat(header.getLastCellNum()).isEqualTo((short) 12);
            assertThat(header.getCell(0).getStringCellValue()).isEqualTo("Semana");
            assertThat(header.getCell(1).getStringCellValue()).isEqualTo("Responsável");
            assertThat(header.getCell(11).getStringCellValue()).isEqualTo("Descrição");

            Row row1 = sheet.getRow(1);
            assertThat(row1.getCell(0).getStringCellValue()).isEqualTo("07/12/2026");
            assertThat(row1.getCell(1).getStringCellValue()).isEqualTo("Ana Paula");
            assertThat(row1.getCell(2).getStringCellValue()).isEqualTo("COORDENADOR");
            assertThat(row1.getCell(3).getStringCellValue()).isEqualTo("Entregue no Prazo");
            assertThat(row1.getCell(4).getStringCellValue()).isEqualTo("07/12/2026 10:30");
            assertThat(row1.getCell(7).getStringCellValue()).isEqualTo("MATUTINO");
            assertThat(row1.getCell(9).getStringCellValue()).isEqualTo("U.E. João da Silva");

            Row row2 = sheet.getRow(2);
            assertThat(row2.getCell(7).getStringCellValue()).isEqualTo("VESPERTINO");

            Row row3 = sheet.getRow(3);
            assertThat(row3.getCell(1).getStringCellValue()).isEqualTo("João Mendes");
            assertThat(row3.getCell(3).getStringCellValue()).isEqualTo("Entregue Fora do Prazo");
            assertThat(row3.getCell(6).getStringCellValue()).isEqualTo("08/12/2026");

            XSSFCellStyle statusAtrasoStyle = (XSSFCellStyle) row3.getCell(3).getCellStyle();
            assertThat(statusAtrasoStyle.getFillForegroundXSSFColor()).isNotNull();
            assertThat(statusAtrasoStyle.getFillForegroundXSSFColor().getARGBHex()).endsWith("FEE2E2");

            assertThat(sheet.getCTWorksheet().isSetAutoFilter()).isTrue();
            assertThat(sheet.getCTWorksheet().getAutoFilter().getRef()).isEqualTo("A1:L4");
        }
    }

    @Test
    @DisplayName("Deve sanitizar caracteres inválidos e limitar nome da aba a 31 caracteres")
    void deveSanitizarETruncarNomeDaAba() throws Exception {
        String nomeInvalido = "Relatório/Geral:2026?*[Semana\\Dezembro]_Muito_Longo";

        byte[] bytes = excelService.gerarRelatorioRotinas(List.of(), nomeInvalido);

        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            String nomeAba = wb.getSheetName(0);
            assertThat(nomeAba).hasSize(31);
            assertThat(nomeAba).doesNotContain("/", "\\", "?", "*", "[", "]", ":");
        }
    }

    @Test
    @DisplayName("Deve gerar apenas o cabeçalho sem auto-filtro quando não houver rotinas")
    void deveLidarComListaVazia() throws Exception {
        byte[] bytes = excelService.gerarRelatorioRotinas(List.of(), "Vazio");

        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            XSSFSheet sheet = wb.getSheet("Vazio");
            assertThat(sheet).isNotNull();
            assertThat(sheet.getLastRowNum()).isEqualTo(0);
            assertThat(sheet.getCTWorksheet().isSetAutoFilter()).isFalse();
        }
    }

    @Test
    @DisplayName("Deve preencher com '-' quando função do usuário ou data de envio forem nulas")
    void deveTratarFuncaoEDataEnvioNulas() throws Exception {
        Usuario admin = Usuario.builder()
            .id(UUID.randomUUID())
            .nome("Admin")
            .funcao(null)
            .build();

        LocalDate inicio = LocalDate.of(2026, 12, 7);
        RotinaSemanal rotina = RotinaSemanal.builder()
            .id(UUID.randomUUID())
            .usuario(admin)
            .dataInicioSemana(inicio)
            .status(StatusRotina.RASCUNHO)
            .dataEnvio(null)
            .itens(new ArrayList<>())
            .build();
        rotina.adicionarItens(List.of(
            ItemRota.builder()
                .diaSemana(DiaSemana.SEGUNDA)
                .dataAtividade(inicio)
                .turno(Turno.MATUTINO)
                .acao(TipoAcao.PLANEJAMENTO)
                .localDescricao("Secretaria")
                .deslocamento(Deslocamento.NAO_SE_APLICA)
                .descricao("Planejamento interno das atividades semanais.")
                .build()
        ));

        byte[] bytes = excelService.gerarRelatorioRotinas(List.of(rotina), "Campos Nulos");

        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            Row row = wb.getSheet("Campos Nulos").getRow(1);
            assertThat(row.getCell(2).getStringCellValue()).isEqualTo("-");
            assertThat(row.getCell(4).getStringCellValue()).isEqualTo("-");
        }
    }
}
