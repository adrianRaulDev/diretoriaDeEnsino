package com.sistema.rotinas.service;

import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.sistema.rotinas.domain.entity.ItemRota;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;

@Service
public class RelatorioPdfService {

    private static final DateTimeFormatter DATE_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    public byte[] gerarRelatorioRotinas(List<RotinaSemanal> rotinas, String titulo) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4.rotate(), 24, 24, 30, 30);
            PdfWriter.getInstance(doc, out);
            doc.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 14);
            Font subtitleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10);
            Font headerFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, Color.WHITE);
            Font bodyFont = FontFactory.getFont(FontFactory.HELVETICA, 8);

            doc.add(new Paragraph(titulo, titleFont));
            doc.add(new Paragraph(" "));

            if (rotinas.isEmpty()) {
                doc.add(new Paragraph("Nenhuma rotina entregue encontrada para o período informado.", bodyFont));
            }

            for (RotinaSemanal r : rotinas) {
                String funcao = r.getUsuario().getFuncao() != null ? r.getUsuario().getFuncao().name() : "-";
                String statusTexto = Boolean.TRUE.equals(r.getEditada())
                    ? r.getStatus().getLabel() + " [Editada · v" + (r.getVersaoAtual() != null ? r.getVersaoAtual() : 2) + "]"
                    : r.getStatus().getLabel();
                doc.add(new Paragraph(
                    String.format("Responsável: %s (%s) | Semana: %s | Status: %s",
                        r.getUsuario().getNome(),
                        funcao,
                        r.getDataInicioSemana().format(DATE_BR),
                        statusTexto),
                    subtitleFont
                ));

                PdfPTable table = new PdfPTable(new float[]{1.2f, 1.0f, 1.3f, 1.8f, 1.1f, 3.6f});
                table.setWidthPercentage(100);
                table.setSpacingBefore(6);
                table.setSpacingAfter(14);

                for (String col : List.of("Dia / Data", "Turno", "Ação", "Local", "Deslocamento", "Descrição")) {
                    PdfPCell cell = new PdfPCell(new Phrase(col, headerFont));
                    cell.setBackgroundColor(new Color(30, 58, 138));
                    cell.setPadding(5);
                    table.addCell(cell);
                }

                r.getItens().stream()
                    .sorted(Comparator.comparing(ItemRota::getDataAtividade).thenComparing(ItemRota::getTurno))
                    .forEach(item -> {
                        table.addCell(new Phrase(item.getDiaSemana() + "\n" + item.getDataAtividade().format(DATE_BR), bodyFont));
                        table.addCell(new Phrase(item.getTurno().name(), bodyFont));
                        table.addCell(new Phrase(item.getAcao().name(), bodyFont));
                        table.addCell(new Phrase(item.getLocalDescricao(), bodyFont));
                        table.addCell(new Phrase(item.getDeslocamento().name(), bodyFont));
                        table.addCell(new Phrase(item.getDescricao(), bodyFont));
                    });

                doc.add(table);
            }

            doc.close();
            return out.toByteArray();
        } catch (Exception e) {
            throw new RuntimeException("Erro ao gerar PDF de rotinas", e);
        }
    }
}
