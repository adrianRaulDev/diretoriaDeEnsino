package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.ItemRota;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.enums.Deslocamento;
import com.sistema.rotinas.domain.enums.StatusRotina;
import com.sistema.rotinas.domain.enums.TipoAcao;
import com.sistema.rotinas.dto.relatorio.RelatorioContexto;
import com.sistema.rotinas.dto.rotina.AlteracaoCampoDto;
import com.sistema.rotinas.dto.rotina.RotinaVersaoResponse;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.*;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class RelatorioExcelService {

    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");
    private static final DateTimeFormatter DATE_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATE_TIME_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private static final String[] COLUNAS_SIMPLES = {
        "Semana", "Responsável", "Função", "Status", "Data Envio",
        "Dia", "Data", "Turno", "Ação", "Local", "Deslocamento", "Descrição"
    };

    private static final int[] LARGURAS_SIMPLES = {
        13 * 256, 26 * 256, 16 * 256, 24 * 256, 18 * 256,
        12 * 256, 13 * 256, 14 * 256, 18 * 256, 28 * 256, 16 * 256, 48 * 256
    };

    private static final String[] COLUNAS_DETALHADAS = {
        "Semana", "Responsável", "Função", "Coordenação", "Status", "Editada", "Versão", "Data Envio",
        "Dia", "Data", "Turno", "Ação", "Local", "Deslocamento", "Descrição", "Justificativa Atraso"
    };

    private static final int[] LARGURAS_DETALHADAS = {
        13 * 256, 26 * 256, 15 * 256, 20 * 256, 26 * 256, 11 * 256, 9 * 256, 18 * 256,
        14 * 256, 13 * 256, 13 * 256, 18 * 256, 28 * 256, 16 * 256, 46 * 256, 34 * 256
    };

    /**
     * Método legado preservado para compatibilidade de testes e chamadas simples.
     */
    public byte[] gerarRelatorioRotinas(List<RotinaSemanal> rotinas, String nomeAba) {
        try (XSSFWorkbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            XSSFSheet sheet = workbook.createSheet(sanitizarNomeAba(nomeAba));
            sheet.createFreezePane(0, 1);

            CellStyle headerStyle = criarEstiloCabecalho(workbook, rgb(27, 73, 133));
            CellStyle bodyStyle = criarEstiloCorpo(workbook, false);
            CellStyle wrapStyle = criarEstiloCorpo(workbook, true);
            CellStyle atrasoStyle = criarEstiloBadge(workbook, rgb(254, 226, 226), rgb(185, 28, 28));

            Row headerRow = sheet.createRow(0);
            headerRow.setHeightInPoints(24);
            for (int i = 0; i < COLUNAS_SIMPLES.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(COLUNAS_SIMPLES[i]);
                cell.setCellStyle(headerStyle);
                sheet.setColumnWidth(i, LARGURAS_SIMPLES[i]);
            }

            int rowIdx = 1;
            for (RotinaSemanal rotina : rotinas) {
                String semana = rotina.getDataInicioSemana().format(DATE_BR);
                String responsavel = rotina.getUsuario().getNome();
                String funcao = rotina.getUsuario().getFuncao() != null ? rotina.getUsuario().getFuncao().name() : "-";
                String statusLabel = Boolean.TRUE.equals(rotina.getEditada())
                    ? rotina.getStatus().getLabel() + " (Editada · v" + (rotina.getVersaoAtual() != null ? rotina.getVersaoAtual() : 2) + ")"
                    : rotina.getStatus().getLabel();
                String dataEnvio = rotina.getDataEnvio() != null ? rotina.getDataEnvio().format(DATE_TIME_BR) : "-";
                boolean foraDoPrazo = rotina.getStatus() == StatusRotina.ENTREGUE_FORA_DO_PRAZO;

                List<ItemRota> itensOrdenados = rotina.getItens().stream()
                    .sorted(Comparator.comparing(ItemRota::getDataAtividade).thenComparing(ItemRota::getTurno))
                    .toList();

                for (ItemRota item : itensOrdenados) {
                    Row row = sheet.createRow(rowIdx++);
                    criarCelula(row, 0, semana, bodyStyle);
                    criarCelula(row, 1, responsavel, bodyStyle);
                    criarCelula(row, 2, funcao, bodyStyle);
                    criarCelula(row, 3, statusLabel, foraDoPrazo ? atrasoStyle : bodyStyle);
                    criarCelula(row, 4, dataEnvio, bodyStyle);
                    criarCelula(row, 5, item.getDiaSemana().name(), bodyStyle);
                    criarCelula(row, 6, item.getDataAtividade().format(DATE_BR), bodyStyle);
                    criarCelula(row, 7, item.getTurno().name(), bodyStyle);
                    criarCelula(row, 8, item.getAcao().name(), bodyStyle);
                    criarCelula(row, 9, item.getLocalDescricao(), wrapStyle);
                    criarCelula(row, 10, item.getDeslocamento().name(), bodyStyle);
                    criarCelula(row, 11, item.getDescricao(), wrapStyle);
                }
            }

            if (rowIdx > 1) {
                sheet.setAutoFilter(new CellRangeAddress(0, rowIdx - 1, 0, COLUNAS_SIMPLES.length - 1));
            }

            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new RuntimeException("Erro ao gerar relatório Excel de rotinas.", e);
        }
    }

    /**
     * Planilha executiva multi-abas: Resumo Executivo + Rotinas Detalhadas + Visitas por Escola + Histórico de Edições.
     */
    public byte[] gerarRelatorioExecutivo(List<RotinaSemanal> rotinas, RelatorioContexto ctx) {
        try (XSSFWorkbook wb = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            CellStyle navyTitle = criarEstiloCabecalho(wb, rgb(12, 35, 64));
            CellStyle blueHeader = criarEstiloCabecalho(wb, rgb(27, 73, 133));
            CellStyle greenHeader = criarEstiloCabecalho(wb, rgb(21, 128, 61));
            CellStyle yellowHeader = criarEstiloBadge(wb, rgb(254, 249, 195), rgb(133, 77, 14));
            CellStyle body = criarEstiloCorpo(wb, false);
            CellStyle wrap = criarEstiloCorpo(wb, true);
            CellStyle bold = criarEstiloNegrito(wb);
            CellStyle noPrazoStyle = criarEstiloBadge(wb, rgb(240, 253, 244), rgb(21, 128, 61));
            CellStyle atrasoStyle = criarEstiloBadge(wb, rgb(255, 247, 237), rgb(194, 65, 12));
            CellStyle editadaStyle = criarEstiloBadge(wb, rgb(254, 252, 232), rgb(161, 98, 7));

            montarAbaResumo(wb, rotinas, ctx, navyTitle, blueHeader, body, bold, noPrazoStyle, atrasoStyle, editadaStyle);
            montarAbaRotinasDetalhadas(wb, rotinas, blueHeader, body, wrap, noPrazoStyle, atrasoStyle, editadaStyle);
            montarAbaVisitasPorEscola(wb, rotinas, greenHeader, body, bold);

            if (ctx.incluirHistorico()) {
                montarAbaHistoricoEdicoes(wb, rotinas, ctx, yellowHeader, body, wrap, atrasoStyle, noPrazoStyle);
            }

            wb.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new RuntimeException("Erro ao gerar relatório Excel executivo.", e);
        }
    }

    private void montarAbaResumo(
        XSSFWorkbook wb,
        List<RotinaSemanal> rotinas,
        RelatorioContexto ctx,
        CellStyle navyTitle,
        CellStyle blueHeader,
        CellStyle body,
        CellStyle bold,
        CellStyle noPrazoStyle,
        CellStyle atrasoStyle,
        CellStyle editadaStyle
    ) {
        XSSFSheet sheet = wb.createSheet("Resumo Executivo");
        sheet.setColumnWidth(0, 32 * 256);
        sheet.setColumnWidth(1, 20 * 256);
        sheet.setColumnWidth(2, 18 * 256);
        sheet.setColumnWidth(3, 36 * 256);

        Row r0 = sheet.createRow(0);
        r0.setHeightInPoints(28);
        criarCelula(r0, 0, "DIRETORIA DE ENSINO — " + ctx.titulo().toUpperCase(Locale.ROOT), navyTitle);
        for (int i = 1; i <= 3; i++) criarCelula(r0, i, "", navyTitle);
        sheet.addMergedRegion(new CellRangeAddress(0, 0, 0, 3));

        Row r1 = sheet.createRow(1);
        criarCelula(r1, 0, "Período:", bold);
        criarCelula(r1, 1, ctx.periodoDescricao(), body);
        criarCelula(r1, 2, "Emitido em:", bold);
        criarCelula(r1, 3, LocalDateTime.now(ZONE_BR).format(DATE_TIME_BR) + " (" + ctx.emitidoPor() + ")", body);

        Row r2 = sheet.createRow(2);
        criarCelula(r2, 0, "Filtros aplicados:", bold);
        criarCelula(r2, 1, ctx.filtrosDescricao(), body);
        sheet.addMergedRegion(new CellRangeAddress(2, 2, 1, 3));

        long total = rotinas.size();
        long noPrazo = rotinas.stream().filter(r -> r.getStatus() == StatusRotina.ENTREGUE_NO_PRAZO).count();
        long foraPrazo = rotinas.stream().filter(r -> r.getStatus() == StatusRotina.ENTREGUE_FORA_DO_PRAZO).count();
        long editadas = rotinas.stream().filter(r -> Boolean.TRUE.equals(r.getEditada())).count();
        long visitas = rotinas.stream().flatMap(r -> r.getItens().stream())
            .filter(i -> i.getDeslocamento() == Deslocamento.APLICA).count();
        String taxaPontualidade = total > 0 ? String.format(Locale.ROOT, "%.1f%%", (noPrazo * 100.0) / total) : "0.0%";

        int rowIdx = 4;
        Row kpiHdr = sheet.createRow(rowIdx++);
        kpiHdr.setHeightInPoints(22);
        criarCelula(kpiHdr, 0, "Indicador Geral", blueHeader);
        criarCelula(kpiHdr, 1, "Quantidade", blueHeader);
        criarCelula(kpiHdr, 2, "Percentual / Ref.", blueHeader);
        criarCelula(kpiHdr, 3, "Observação", blueHeader);

        adicionarLinhaKpi(sheet, rowIdx++, "Total de Rotinas Entregues", total, "100%", "Rotinas no recorte filtrado", body, bold);
        adicionarLinhaKpi(sheet, rowIdx++, "Entregues no Prazo", noPrazo, taxaPontualidade, "Entregas pontuais", body, noPrazoStyle);
        adicionarLinhaKpi(sheet, rowIdx++, "Entregues Fora do Prazo (Com Atraso)", foraPrazo,
            total > 0 ? String.format(Locale.ROOT, "%.1f%%", (foraPrazo * 100.0) / total) : "0.0%", "Com liberação da Diretoria", body, atrasoStyle);
        adicionarLinhaKpi(sheet, rowIdx++, "Rotinas Editadas Pós-Envio", editadas,
            total > 0 ? String.format(Locale.ROOT, "%.1f%%", (editadas * 100.0) / total) : "0.0%", "Com histórico de versões arquivado", body, editadaStyle);
        adicionarLinhaKpi(sheet, rowIdx++, "Total de Visitas em Campo (APLICA)", visitas,
            rotinas.stream().mapToLong(r -> r.getItens().size()).sum() + " turnos", "Turnos com deslocamento aplicado", body, bold);

        // Tabela por Divisão
        rowIdx++;
        Row divHdr = sheet.createRow(rowIdx++);
        divHdr.setHeightInPoints(22);
        criarCelula(divHdr, 0, "Coordenação", blueHeader);
        criarCelula(divHdr, 1, "Rotinas", blueHeader);
        criarCelula(divHdr, 2, "No Prazo", blueHeader);
        criarCelula(divHdr, 3, "Fora do Prazo", blueHeader);

        Map<String, List<RotinaSemanal>> porDiv = rotinas.stream().collect(Collectors.groupingBy(
            r -> r.getUsuario().getCoordenacaoNomeSeguro() != null && !r.getUsuario().getCoordenacaoNomeSeguro().isBlank()
                ? r.getUsuario().getCoordenacaoNomeSeguro() : "Sem Coordenação",
            TreeMap::new,
            Collectors.toList()
        ));
        for (var entry : porDiv.entrySet()) {
            List<RotinaSemanal> list = entry.getValue();
            long np = list.stream().filter(r -> r.getStatus() == StatusRotina.ENTREGUE_NO_PRAZO).count();
            long fp = list.stream().filter(r -> r.getStatus() == StatusRotina.ENTREGUE_FORA_DO_PRAZO).count();
            Row row = sheet.createRow(rowIdx++);
            criarCelula(row, 0, entry.getKey(), body);
            criarCelulaNum(row, 1, list.size(), bold);
            criarCelulaNum(row, 2, np, noPrazoStyle);
            criarCelulaNum(row, 3, fp, fp > 0 ? atrasoStyle : body);
        }

        // Tabela por Tipo de Ação
        rowIdx++;
        Row acaoHdr = sheet.createRow(rowIdx++);
        acaoHdr.setHeightInPoints(22);
        criarCelula(acaoHdr, 0, "Tipo de Ação (Turnos)", blueHeader);
        criarCelula(acaoHdr, 1, "Total de Turnos", blueHeader);
        criarCelula(acaoHdr, 2, "Com Deslocamento", blueHeader);
        criarCelula(acaoHdr, 3, "Sem Deslocamento", blueHeader);

        List<ItemRota> todosItens = rotinas.stream().flatMap(r -> r.getItens().stream()).toList();
        for (TipoAcao acao : TipoAcao.values()) {
            long totAcao = todosItens.stream().filter(i -> i.getAcao() == acao).count();
            long comDesl = todosItens.stream().filter(i -> i.getAcao() == acao && i.getDeslocamento() == Deslocamento.APLICA).count();
            Row row = sheet.createRow(rowIdx++);
            criarCelula(row, 0, acao.name(), body);
            criarCelulaNum(row, 1, totAcao, bold);
            criarCelulaNum(row, 2, comDesl, body);
            criarCelulaNum(row, 3, totAcao - comDesl, body);
        }
    }

    private void montarAbaRotinasDetalhadas(
        XSSFWorkbook wb,
        List<RotinaSemanal> rotinas,
        CellStyle headerStyle,
        CellStyle body,
        CellStyle wrap,
        CellStyle noPrazoStyle,
        CellStyle atrasoStyle,
        CellStyle editadaStyle
    ) {
        XSSFSheet sheet = wb.createSheet("Rotinas Detalhadas");
        sheet.createFreezePane(0, 1);

        Row headerRow = sheet.createRow(0);
        headerRow.setHeightInPoints(24);
        for (int i = 0; i < COLUNAS_DETALHADAS.length; i++) {
            criarCelula(headerRow, i, COLUNAS_DETALHADAS[i], headerStyle);
            sheet.setColumnWidth(i, LARGURAS_DETALHADAS[i]);
        }

        int rowIdx = 1;
        for (RotinaSemanal rotina : rotinas) {
            String semana = rotina.getDataInicioSemana().format(DATE_BR);
            String responsavel = rotina.getUsuario().getNome();
            String funcao = rotina.getUsuario().getFuncao() != null ? rotina.getUsuario().getFuncao().name() : "-";
            String divisao = rotina.getUsuario().getCoordenacaoNomeSeguro() != null ? rotina.getUsuario().getCoordenacaoNomeSeguro() : "-";
            String statusLabel = rotina.getStatus().getLabel();
            boolean editada = Boolean.TRUE.equals(rotina.getEditada());
            String versao = "v" + (rotina.getVersaoAtual() != null ? rotina.getVersaoAtual() : 1);
            String dataEnvio = rotina.getDataEnvio() != null ? rotina.getDataEnvio().format(DATE_TIME_BR) : "-";
            String justificativa = rotina.getJustificativaAtraso() != null ? rotina.getJustificativaAtraso() : "";
            CellStyle stStyle = rotina.getStatus() == StatusRotina.ENTREGUE_FORA_DO_PRAZO ? atrasoStyle : noPrazoStyle;

            List<ItemRota> itens = rotina.getItens().stream()
                .sorted(Comparator.comparing(ItemRota::getDataAtividade).thenComparing(ItemRota::getTurno))
                .toList();

            for (ItemRota item : itens) {
                Row row = sheet.createRow(rowIdx++);
                criarCelula(row, 0, semana, body);
                criarCelula(row, 1, responsavel, body);
                criarCelula(row, 2, funcao, body);
                criarCelula(row, 3, divisao, body);
                criarCelula(row, 4, statusLabel, stStyle);
                criarCelula(row, 5, editada ? "Sim" : "Não", editada ? editadaStyle : body);
                criarCelula(row, 6, versao, body);
                criarCelula(row, 7, dataEnvio, body);
                criarCelula(row, 8, item.getDiaSemana().name(), body);
                criarCelula(row, 9, item.getDataAtividade().format(DATE_BR), body);
                criarCelula(row, 10, item.getTurno().name(), body);
                criarCelula(row, 11, item.getAcao().name(), body);
                criarCelula(row, 12, item.getLocalDescricao(), wrap);
                criarCelula(row, 13, item.getDeslocamento().name(), body);
                criarCelula(row, 14, item.getDescricao(), wrap);
                criarCelula(row, 15, justificativa, wrap);
            }
        }

        if (rowIdx > 1) {
            sheet.setAutoFilter(new CellRangeAddress(0, rowIdx - 1, 0, COLUNAS_DETALHADAS.length - 1));
        }
    }

    private void montarAbaVisitasPorEscola(
        XSSFWorkbook wb,
        List<RotinaSemanal> rotinas,
        CellStyle headerStyle,
        CellStyle body,
        CellStyle bold
    ) {
        XSSFSheet sheet = wb.createSheet("Visitas por Escola");
        sheet.createFreezePane(0, 1);

        String[] cols = {"Responsável", "Coordenação", "Local / Escola", "Total de Visitas (APLICA)"};
        int[] widths = {28 * 256, 22 * 256, 36 * 256, 24 * 256};

        Row hdr = sheet.createRow(0);
        hdr.setHeightInPoints(24);
        for (int i = 0; i < cols.length; i++) {
            criarCelula(hdr, i, cols[i], headerStyle);
            sheet.setColumnWidth(i, widths[i]);
        }

        record ChaveVisita(String responsavel, String divisao, String local) {}
        Map<ChaveVisita, Long> contagem = new TreeMap<>(
            Comparator.comparing(ChaveVisita::responsavel).thenComparing(ChaveVisita::local)
        );

        for (RotinaSemanal r : rotinas) {
            String resp = r.getUsuario().getNome();
            String div = r.getUsuario().getCoordenacaoNomeSeguro() != null ? r.getUsuario().getCoordenacaoNomeSeguro() : "-";
            for (ItemRota it : r.getItens()) {
                if (it.getDeslocamento() == Deslocamento.APLICA) {
                    ChaveVisita k = new ChaveVisita(resp, div, it.getLocalDescricao());
                    contagem.merge(k, 1L, Long::sum);
                }
            }
        }

        int rowIdx = 1;
        for (var e : contagem.entrySet()) {
            Row row = sheet.createRow(rowIdx++);
            criarCelula(row, 0, e.getKey().responsavel(), body);
            criarCelula(row, 1, e.getKey().divisao(), body);
            criarCelula(row, 2, e.getKey().local(), body);
            criarCelulaNum(row, 3, e.getValue(), bold);
        }

        if (rowIdx > 1) {
            sheet.setAutoFilter(new CellRangeAddress(0, rowIdx - 1, 0, cols.length - 1));
        }
    }

    private void montarAbaHistoricoEdicoes(
        XSSFWorkbook wb,
        List<RotinaSemanal> rotinas,
        RelatorioContexto ctx,
        CellStyle headerStyle,
        CellStyle body,
        CellStyle wrap,
        CellStyle antesStyle,
        CellStyle depoisStyle
    ) {
        XSSFSheet sheet = wb.createSheet("Histórico de Edições");
        sheet.createFreezePane(0, 1);

        String[] cols = {
            "Semana", "Responsável", "Versão Arquivada", "Data da Edição", "Aprovado por",
            "Motivo da Edição", "Dia / Turno", "Campo", "Valor Anterior", "Valor Novo"
        };
        int[] widths = {
            13 * 256, 24 * 256, 16 * 256, 18 * 256, 22 * 256,
            32 * 256, 20 * 256, 15 * 256, 34 * 256, 34 * 256
        };

        Row hdr = sheet.createRow(0);
        hdr.setHeightInPoints(24);
        for (int i = 0; i < cols.length; i++) {
            criarCelula(hdr, i, cols[i], headerStyle);
            sheet.setColumnWidth(i, widths[i]);
        }

        int rowIdx = 1;
        Map<UUID, List<RotinaVersaoResponse>> mapa = ctx.historicoPorRotina() != null ? ctx.historicoPorRotina() : Map.of();
        for (RotinaSemanal r : rotinas) {
            List<RotinaVersaoResponse> versoes = mapa.getOrDefault(r.getId(), List.of());
            for (RotinaVersaoResponse v : versoes) {
                String sem = r.getDataInicioSemana().format(DATE_BR);
                String dataEd = v.criadoEm() != null ? v.criadoEm().format(DATE_TIME_BR) : "-";
                String aprov = v.aprovadoPorNome() != null ? v.aprovadoPorNome() : "-";
                String motivo = v.motivoEdicao() != null ? v.motivoEdicao() : "-";
                List<AlteracaoCampoDto> diffs = v.alteracoes() != null && !v.alteracoes().isEmpty()
                    ? v.alteracoes()
                    : List.of(new AlteracaoCampoDto("-", "-", "-", "-", "-"));

                for (AlteracaoCampoDto d : diffs) {
                    Row row = sheet.createRow(rowIdx++);
                    criarCelula(row, 0, sem, body);
                    criarCelula(row, 1, r.getUsuario().getNome(), body);
                    criarCelula(row, 2, "v" + v.numeroVersao(), body);
                    criarCelula(row, 3, dataEd, body);
                    criarCelula(row, 4, aprov, body);
                    criarCelula(row, 5, motivo, wrap);
                    criarCelula(row, 6, d.diaSemana() + " · " + d.turno(), body);
                    criarCelula(row, 7, d.campo(), body);
                    criarCelula(row, 8, d.valorAnterior(), antesStyle);
                    criarCelula(row, 9, d.valorNovo(), depoisStyle);
                }
            }
        }

        if (rowIdx > 1) {
            sheet.setAutoFilter(new CellRangeAddress(0, rowIdx - 1, 0, cols.length - 1));
        }
    }

    private void adicionarLinhaKpi(
        XSSFSheet sheet, int rowIdx, String label, long valor, String ref, String obs, CellStyle body, CellStyle valStyle
    ) {
        Row r = sheet.createRow(rowIdx);
        criarCelula(r, 0, label, body);
        criarCelulaNum(r, 1, valor, valStyle);
        criarCelula(r, 2, ref, body);
        criarCelula(r, 3, obs, body);
    }

    private void criarCelula(Row row, int col, String valor, CellStyle style) {
        Cell cell = row.createCell(col);
        cell.setCellValue(valor != null ? valor : "");
        cell.setCellStyle(style);
    }

    private void criarCelulaNum(Row row, int col, long valor, CellStyle style) {
        Cell cell = row.createCell(col);
        cell.setCellValue(valor);
        cell.setCellStyle(style);
    }

    private byte[] rgb(int r, int g, int b) {
        return new byte[]{(byte) r, (byte) g, (byte) b};
    }

    private CellStyle criarEstiloCabecalho(XSSFWorkbook wb, byte[] bgRgb) {
        XSSFCellStyle style = wb.createCellStyle();
        style.setFillForegroundColor(new XSSFColor(bgRgb, null));
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        style.setAlignment(HorizontalAlignment.CENTER);
        style.setVerticalAlignment(VerticalAlignment.CENTER);
        aplicarBordas(style);

        XSSFFont font = wb.createFont();
        font.setBold(true);
        font.setColor(IndexedColors.WHITE.getIndex());
        font.setFontHeightInPoints((short) 10);
        style.setFont(font);
        return style;
    }

    private CellStyle criarEstiloCorpo(XSSFWorkbook wb, boolean wrapText) {
        CellStyle style = wb.createCellStyle();
        style.setVerticalAlignment(VerticalAlignment.TOP);
        style.setWrapText(wrapText);
        aplicarBordas(style);

        Font font = wb.createFont();
        font.setFontHeightInPoints((short) 9);
        style.setFont(font);
        return style;
    }

    private CellStyle criarEstiloNegrito(XSSFWorkbook wb) {
        CellStyle style = criarEstiloCorpo(wb, false);
        Font font = wb.createFont();
        font.setBold(true);
        font.setFontHeightInPoints((short) 9);
        style.setFont(font);
        return style;
    }

    private CellStyle criarEstiloBadge(XSSFWorkbook wb, byte[] bgRgb, byte[] fgRgb) {
        XSSFCellStyle style = wb.createCellStyle();
        style.setFillForegroundColor(new XSSFColor(bgRgb, null));
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        style.setVerticalAlignment(VerticalAlignment.TOP);
        style.setWrapText(true);
        aplicarBordas(style);

        XSSFFont font = wb.createFont();
        font.setBold(true);
        font.setColor(new XSSFColor(fgRgb, null));
        font.setFontHeightInPoints((short) 9);
        style.setFont(font);
        return style;
    }

    private void aplicarBordas(CellStyle style) {
        style.setBorderTop(BorderStyle.THIN);
        style.setBorderBottom(BorderStyle.THIN);
        style.setBorderLeft(BorderStyle.THIN);
        style.setBorderRight(BorderStyle.THIN);
    }

    private String sanitizarNomeAba(String nome) {
        String limpo = nome.replaceAll("[\\\\/?*\\[\\]:]", "-");
        return limpo.length() > 31 ? limpo.substring(0, 31) : limpo;
    }
}
