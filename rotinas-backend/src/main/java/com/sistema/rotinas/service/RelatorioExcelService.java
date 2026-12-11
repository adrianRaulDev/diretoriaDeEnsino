package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.ItemRota;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.*;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;

@Service
public class RelatorioExcelService {

    private static final DateTimeFormatter DATE_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATE_TIME_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private static final String[] COLUNAS = {
        "Semana", "Responsável", "Função", "Status", "Data Envio",
        "Dia", "Data", "Turno", "Ação", "Local", "Deslocamento", "Descrição"
    };

    private static final int[] LARGURAS = {
        13 * 256, 26 * 256, 16 * 256, 24 * 256, 18 * 256,
        12 * 256, 13 * 256, 14 * 256, 18 * 256, 28 * 256, 16 * 256, 48 * 256
    };

    public byte[] gerarRelatorioRotinas(List<RotinaSemanal> rotinas, String nomeAba) {
        try (XSSFWorkbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            XSSFSheet sheet = workbook.createSheet(sanitizarNomeAba(nomeAba));
            sheet.createFreezePane(0, 1);

            CellStyle headerStyle = criarEstiloCabecalho(workbook);
            CellStyle bodyStyle = criarEstiloCorpo(workbook, false);
            CellStyle wrapStyle = criarEstiloCorpo(workbook, true);
            CellStyle atrasoStyle = criarEstiloAtraso(workbook);

            Row headerRow = sheet.createRow(0);
            headerRow.setHeightInPoints(24);
            for (int i = 0; i < COLUNAS.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(COLUNAS[i]);
                cell.setCellStyle(headerStyle);
                sheet.setColumnWidth(i, LARGURAS[i]);
            }

            int rowIdx = 1;
            for (RotinaSemanal rotina : rotinas) {
                String semana = rotina.getDataInicioSemana().format(DATE_BR);
                String responsavel = rotina.getUsuario().getNome();
                String funcao = rotina.getUsuario().getFuncao() != null
                    ? rotina.getUsuario().getFuncao().name()
                    : "-";
                String statusLabel = Boolean.TRUE.equals(rotina.getEditada())
                    ? rotina.getStatus().getLabel() + " (Editada · v" + (rotina.getVersaoAtual() != null ? rotina.getVersaoAtual() : 2) + ")"
                    : rotina.getStatus().getLabel();
                String dataEnvio = rotina.getDataEnvio() != null
                    ? rotina.getDataEnvio().format(DATE_TIME_BR)
                    : "-";
                boolean foraDoPrazo = rotina.getStatus().name().equals("ENTREGUE_FORA_DO_PRAZO");

                List<ItemRota> itensOrdenados = rotina.getItens().stream()
                    .sorted(Comparator.comparing(ItemRota::getDataAtividade)
                        .thenComparing(ItemRota::getTurno))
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
                sheet.setAutoFilter(new CellRangeAddress(0, rowIdx - 1, 0, COLUNAS.length - 1));
            }

            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new RuntimeException("Erro ao gerar relatório Excel de rotinas.", e);
        }
    }

    private void criarCelula(Row row, int col, String valor, CellStyle style) {
        Cell cell = row.createCell(col);
        cell.setCellValue(valor != null ? valor : "");
        cell.setCellStyle(style);
    }

    private CellStyle criarEstiloCabecalho(XSSFWorkbook wb) {
        XSSFCellStyle style = wb.createCellStyle();
        style.setFillForegroundColor(new XSSFColor(new byte[]{(byte) 30, (byte) 58, (byte) 138}, null));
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

    private CellStyle criarEstiloAtraso(XSSFWorkbook wb) {
        XSSFCellStyle style = wb.createCellStyle();
        style.setFillForegroundColor(new XSSFColor(new byte[]{(byte) 254, (byte) 226, (byte) 226}, null));
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        style.setVerticalAlignment(VerticalAlignment.TOP);
        aplicarBordas(style);

        XSSFFont font = wb.createFont();
        font.setBold(true);
        font.setColor(new XSSFColor(new byte[]{(byte) 185, (byte) 28, (byte) 28}, null));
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
