package com.sistema.rotinas.service;

import com.lowagie.text.*;
import com.lowagie.text.pdf.*;
import com.sistema.rotinas.domain.entity.ItemRota;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.enums.*;
import com.sistema.rotinas.dto.relatorio.RelatorioContexto;
import com.sistema.rotinas.dto.rotina.AlteracaoCampoDto;
import com.sistema.rotinas.dto.rotina.RotinaVersaoResponse;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;

@Service
public class RelatorioPdfService {

    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");
    private static final DateTimeFormatter DATE_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATE_TIME_BR = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    // Paleta institucional formal (Azul, Verde, Amarelo, Laranja)
    private static final Color NAVY = new Color(12, 35, 64);
    private static final Color BLUE = new Color(27, 73, 133);
    private static final Color BLUE_SOFT = new Color(239, 246, 255);
    private static final Color GREEN = new Color(21, 128, 61);
    private static final Color GREEN_SOFT = new Color(240, 253, 244);
    private static final Color YELLOW = new Color(180, 125, 6);
    private static final Color YELLOW_BRIGHT = new Color(234, 179, 8);
    private static final Color YELLOW_SOFT = new Color(254, 252, 232);
    private static final Color ORANGE = new Color(194, 65, 12);
    private static final Color ORANGE_BRIGHT = new Color(234, 88, 12);
    private static final Color ORANGE_SOFT = new Color(255, 247, 237);
    private static final Color BORDER = new Color(226, 232, 240);
    private static final Color ZEBRA = new Color(248, 250, 252);
    private static final Color TEXT_MAIN = new Color(15, 23, 42);
    private static final Color TEXT_MUTED = new Color(100, 116, 139);

    public byte[] gerarRelatorioRotinas(List<RotinaSemanal> rotinas, String titulo) {
        return gerarRelatorioCompleto(rotinas, RelatorioContexto.simples(titulo));
    }

    public byte[] gerarRelatorioCompleto(List<RotinaSemanal> rotinas, RelatorioContexto ctx) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4.rotate(), 28, 28, 28, 38);
            PdfWriter writer = PdfWriter.getInstance(doc, out);
            String emitidoEm = LocalDateTime.now(ZONE_BR).format(DATE_TIME_BR);
            writer.setPageEvent(new RodapeInstitucionalEvent(emitidoEm, ctx.emitidoPor()));
            doc.open();

            adicionarFaixaInstitucional(doc);
            adicionarCabecalhoInstitucional(doc, ctx, emitidoEm);
            adicionarResumoKpis(doc, rotinas);

            if (rotinas.isEmpty()) {
                PdfPTable emptyBox = new PdfPTable(1);
                emptyBox.setWidthPercentage(100);
                PdfPCell c = new PdfPCell(new Phrase(
                    "Nenhuma rotina entregue encontrada para os filtros e período informados.",
                    FontFactory.getFont(FontFactory.HELVETICA_OBLIQUE, 10, TEXT_MUTED)
                ));
                c.setPadding(18);
                c.setHorizontalAlignment(Element.ALIGN_CENTER);
                c.setBorderColor(BORDER);
                c.setBackgroundColor(ZEBRA);
                emptyBox.addCell(c);
                doc.add(emptyBox);
            } else {
                for (int idx = 0; idx < rotinas.size(); idx++) {
                    RotinaSemanal r = rotinas.get(idx);
                    if (idx > 0 && !ctx.individual()) {
                        doc.newPage();
                    }
                    adicionarBlocoRotina(doc, r, ctx);
                }

                if (ctx.individual() && rotinas.size() == 1) {
                    adicionarBlocoAssinaturas(doc, rotinas.get(0));
                }
            }

            doc.close();
            return out.toByteArray();
        } catch (Exception e) {
            throw new RuntimeException("Erro ao gerar PDF de rotinas", e);
        }
    }

    private void adicionarFaixaInstitucional(Document doc) throws DocumentException {
        PdfPTable ribbon = new PdfPTable(new float[]{42f, 26f, 17f, 15f});
        ribbon.setWidthPercentage(100);
        ribbon.setSpacingAfter(0);
        for (Color color : List.of(BLUE, GREEN, YELLOW_BRIGHT, ORANGE_BRIGHT)) {
            PdfPCell seg = new PdfPCell(new Phrase(""));
            seg.setFixedHeight(4f);
            seg.setBackgroundColor(color);
            seg.setBorder(Rectangle.NO_BORDER);
            ribbon.addCell(seg);
        }
        doc.add(ribbon);
    }

    private void adicionarCabecalhoInstitucional(Document doc, RelatorioContexto ctx, String emitidoEm)
        throws DocumentException {
        PdfPTable header = new PdfPTable(new float[]{72f, 28f});
        header.setWidthPercentage(100);
        header.setSpacingAfter(12);

        Font eyebrowFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8, new Color(147, 197, 253));
        Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 15, Color.WHITE);
        Font subFont = FontFactory.getFont(FontFactory.HELVETICA, 9, new Color(226, 232, 240));
        Font metaFont = FontFactory.getFont(FontFactory.HELVETICA, 8, new Color(203, 213, 225));

        Paragraph left = new Paragraph();
        left.add(new Chunk("DIRETORIA DE ENSINO · SECRETARIA DE EDUCAÇÃO\n", eyebrowFont));
        left.add(new Chunk(ctx.titulo() + "\n", titleFont));
        if (ctx.periodoDescricao() != null && !ctx.periodoDescricao().isBlank()) {
            left.add(new Chunk(ctx.periodoDescricao(), subFont));
        }

        PdfPCell leftCell = new PdfPCell(left);
        leftCell.setBackgroundColor(NAVY);
        leftCell.setBorder(Rectangle.NO_BORDER);
        leftCell.setPadding(12);
        leftCell.setVerticalAlignment(Element.ALIGN_MIDDLE);
        header.addCell(leftCell);

        Paragraph right = new Paragraph();
        right.setAlignment(Element.ALIGN_RIGHT);
        right.add(new Chunk("Emitido em: " + emitidoEm + "\n", metaFont));
        right.add(new Chunk("Por: " + (ctx.emitidoPor() != null ? ctx.emitidoPor() : "Sistema") + "\n", metaFont));
        if (ctx.filtrosDescricao() != null && !ctx.filtrosDescricao().isBlank()) {
            right.add(new Chunk("Filtros: " + ctx.filtrosDescricao(), metaFont));
        }

        PdfPCell rightCell = new PdfPCell(right);
        rightCell.setBackgroundColor(NAVY);
        rightCell.setBorder(Rectangle.NO_BORDER);
        rightCell.setPadding(12);
        rightCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
        rightCell.setVerticalAlignment(Element.ALIGN_MIDDLE);
        header.addCell(rightCell);

        doc.add(header);
    }

    private void adicionarResumoKpis(Document doc, List<RotinaSemanal> rotinas) throws DocumentException {
        long total = rotinas.size();
        long noPrazo = rotinas.stream().filter(r -> r.getStatus() == StatusRotina.ENTREGUE_NO_PRAZO).count();
        long foraPrazo = rotinas.stream().filter(r -> r.getStatus() == StatusRotina.ENTREGUE_FORA_DO_PRAZO).count();
        long editadas = rotinas.stream().filter(r -> Boolean.TRUE.equals(r.getEditada())).count();
        long visitas = rotinas.stream()
            .flatMap(r -> r.getItens().stream())
            .filter(i -> i.getDeslocamento() == Deslocamento.APLICA)
            .count();

        PdfPTable kpis = new PdfPTable(5);
        kpis.setWidthPercentage(100);
        kpis.setSpacingAfter(12);

        kpis.addCell(criarKpiCell("ROTINAS NO RELATÓRIO", String.valueOf(total), BLUE, BLUE_SOFT));
        kpis.addCell(criarKpiCell("ENTREGUES NO PRAZO", String.valueOf(noPrazo), GREEN, GREEN_SOFT));
        kpis.addCell(criarKpiCell("FORA DO PRAZO", String.valueOf(foraPrazo), ORANGE, ORANGE_SOFT));
        kpis.addCell(criarKpiCell("ROTINAS EDITADAS", String.valueOf(editadas), YELLOW, YELLOW_SOFT));
        kpis.addCell(criarKpiCell("VISITAS EM CAMPO", String.valueOf(visitas), NAVY, ZEBRA));

        doc.add(kpis);
    }

    private PdfPCell criarKpiCell(String label, String valor, Color accent, Color bg) {
        Paragraph p = new Paragraph();
        p.add(new Chunk(label + "\n", FontFactory.getFont(FontFactory.HELVETICA_BOLD, 7, TEXT_MUTED)));
        p.add(new Chunk(valor, FontFactory.getFont(FontFactory.HELVETICA_BOLD, 14, accent)));

        PdfPCell cell = new PdfPCell(p);
        cell.setBackgroundColor(bg);
        cell.setBorderColor(BORDER);
        cell.setBorderWidth(0.75f);
        cell.setBorderWidthTop(2.5f);
        cell.setBorderColorTop(accent);
        cell.setPadding(8);
        return cell;
    }

    private void adicionarBlocoRotina(Document doc, RotinaSemanal r, RelatorioContexto ctx) throws DocumentException {
        Font labelFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8, TEXT_MUTED);
        Font valFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, TEXT_MAIN);
        Font headerFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8.5f, Color.WHITE);
        Font bodyFont = FontFactory.getFont(FontFactory.HELVETICA, 8, TEXT_MAIN);
        Font boldBodyFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8, TEXT_MAIN);

        String funcao = formatarFuncao(r.getUsuario().getFuncao());
        String divisao = r.getUsuario().getCoordenacaoNomeSeguro() != null && !r.getUsuario().getCoordenacaoNomeSeguro().isBlank()
            ? r.getUsuario().getCoordenacaoNomeSeguro() : "Não informada";
        String semanaStr = r.getDataInicioSemana().format(DATE_BR)
            + " a " + r.getDataInicioSemana().plusDays(4).format(DATE_BR);
        String envioStr = r.getDataEnvio() != null ? r.getDataEnvio().format(DATE_TIME_BR) : "—";
        String statusStr = Boolean.TRUE.equals(r.getEditada())
            ? r.getStatus().getLabel() + "  [Editada · v" + (r.getVersaoAtual() != null ? r.getVersaoAtual() : 2) + "]"
            : r.getStatus().getLabel();
        Color statusColor = r.getStatus() == StatusRotina.ENTREGUE_FORA_DO_PRAZO ? ORANGE : GREEN;

        // Card de Metadados do Responsável
        PdfPTable meta = new PdfPTable(new float[]{34f, 18f, 20f, 28f});
        meta.setWidthPercentage(100);
        meta.setSpacingAfter(6);

        meta.addCell(criarMetaCell("RESPONSÁVEL", r.getUsuario().getNome(), labelFont, valFont));
        meta.addCell(criarMetaCell("FUNÇÃO / COORDENAÇÃO", funcao + " · " + divisao, labelFont, valFont));
        meta.addCell(criarMetaCell("PERÍODO DA SEMANA", semanaStr, labelFont, valFont));
        meta.addCell(criarMetaCell("STATUS / ENVIO", statusStr + "\nEnvio: " + envioStr, labelFont,
            FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8, statusColor)));

        doc.add(meta);

        // Justificativa de atraso (se existir)
        if (r.getJustificativaAtraso() != null && !r.getJustificativaAtraso().isBlank()) {
            PdfPTable justBox = new PdfPTable(1);
            justBox.setWidthPercentage(100);
            justBox.setSpacingAfter(6);
            Paragraph jp = new Paragraph();
            jp.add(new Chunk("Justificativa de Atraso: ", FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8, ORANGE)));
            jp.add(new Chunk(r.getJustificativaAtraso(), bodyFont));
            if (r.getJustificativaPdfNome() != null && !r.getJustificativaPdfNome().isBlank()) {
                jp.add(new Chunk("  |  Anexo PDF: " + r.getJustificativaPdfNome(),
                    FontFactory.getFont(FontFactory.HELVETICA_OBLIQUE, 8, BLUE)));
            }
            PdfPCell jc = new PdfPCell(jp);
            jc.setBackgroundColor(ORANGE_SOFT);
            jc.setBorderColor(BORDER);
            jc.setBorderWidthLeft(3f);
            jc.setBorderColorLeft(ORANGE_BRIGHT);
            jc.setPadding(6);
            justBox.addCell(jc);
            doc.add(justBox);
        }

        // Tabela de Turnos
        PdfPTable table = new PdfPTable(new float[]{13f, 10f, 14f, 19f, 12f, 32f});
        table.setWidthPercentage(100);
        table.setHeaderRows(1);
        table.setSplitLate(false);
        table.setSpacingAfter(10);

        for (String col : List.of("Dia / Data", "Turno", "Ação", "Local", "Deslocamento", "Descrição da Atividade")) {
            PdfPCell cell = new PdfPCell(new Phrase(col, headerFont));
            cell.setBackgroundColor(BLUE);
            cell.setBorderColor(BLUE);
            cell.setPadding(6);
            table.addCell(cell);
        }

        List<ItemRota> itens = r.getItens().stream()
            .sorted(Comparator.comparing(ItemRota::getDataAtividade).thenComparing(ItemRota::getTurno))
            .toList();

        for (int i = 0; i < itens.size(); i++) {
            ItemRota item = itens.get(i);
            Color rowBg = (i % 2 == 1) ? ZEBRA : Color.WHITE;

            table.addCell(criarBodyCell(
                formatarDia(item.getDiaSemana()) + "\n" + item.getDataAtividade().format(DATE_BR),
                boldBodyFont, rowBg
            ));
            table.addCell(criarBodyCell(formatarTurno(item.getTurno()), bodyFont, rowBg));
            table.addCell(criarBodyCell(formatarAcao(item.getAcao()), bodyFont, rowBg));
            table.addCell(criarBodyCell(item.getLocalDescricao(), bodyFont, rowBg));
            table.addCell(criarBodyCell(
                formatarDeslocamento(item.getDeslocamento()),
                item.getDeslocamento() == Deslocamento.APLICA
                    ? FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8, GREEN)
                    : bodyFont,
                rowBg
            ));
            table.addCell(criarBodyCell(item.getDescricao(), bodyFont, rowBg));
        }

        doc.add(table);

        // Histórico de Edições (se solicitado e existente)
        if (ctx.incluirHistorico() && ctx.historicoPorRotina() != null) {
            List<RotinaVersaoResponse> versoes = ctx.historicoPorRotina().getOrDefault(r.getId(), List.of());
            if (!versoes.isEmpty()) {
                adicionarHistoricoEdicoes(doc, versoes);
            }
        }
    }

    private void adicionarHistoricoEdicoes(Document doc, List<RotinaVersaoResponse> versoes) throws DocumentException {
        Font sectionFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, YELLOW);
        Font headerFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 7.5f, TEXT_MAIN);
        Font bodyFont = FontFactory.getFont(FontFactory.HELVETICA, 7.5f, TEXT_MAIN);

        Paragraph titulo = new Paragraph("Registro de Alterações e Versões Anteriores", sectionFont);
        titulo.setSpacingBefore(2);
        titulo.setSpacingAfter(4);
        doc.add(titulo);

        PdfPTable hist = new PdfPTable(new float[]{9f, 15f, 16f, 12f, 24f, 24f});
        hist.setWidthPercentage(100);
        hist.setHeaderRows(1);
        hist.setSpacingAfter(10);

        for (String col : List.of("Versão", "Data / Aprovador", "Dia / Turno", "Campo", "Antes", "Depois")) {
            PdfPCell c = new PdfPCell(new Phrase(col, headerFont));
            c.setBackgroundColor(YELLOW_SOFT);
            c.setBorderColor(BORDER);
            c.setPadding(5);
            hist.addCell(c);
        }

        for (RotinaVersaoResponse v : versoes) {
            String meta = (v.criadoEm() != null ? v.criadoEm().format(DATE_TIME_BR) : "—")
                + "\nAprov.: " + (v.aprovadoPorNome() != null ? v.aprovadoPorNome() : "—");
            if (v.alteracoes() == null || v.alteracoes().isEmpty()) {
                hist.addCell(criarBodyCell("v" + v.numeroVersao(), bodyFont, Color.WHITE));
                hist.addCell(criarBodyCell(meta, bodyFont, Color.WHITE));
                hist.addCell(criarBodyCell("—", bodyFont, Color.WHITE));
                hist.addCell(criarBodyCell("Motivo", bodyFont, Color.WHITE));
                hist.addCell(criarBodyCell("—", bodyFont, Color.WHITE));
                hist.addCell(criarBodyCell(v.motivoEdicao() != null ? v.motivoEdicao() : "—", bodyFont, Color.WHITE));
            } else {
                for (AlteracaoCampoDto a : v.alteracoes()) {
                    hist.addCell(criarBodyCell("v" + v.numeroVersao() + " → v" + (v.numeroVersao() + 1), bodyFont, Color.WHITE));
                    hist.addCell(criarBodyCell(meta, bodyFont, Color.WHITE));
                    hist.addCell(criarBodyCell(a.diaSemana() + " · " + a.turno(), bodyFont, Color.WHITE));
                    hist.addCell(criarBodyCell(a.campo(), bodyFont, Color.WHITE));
                    hist.addCell(criarBodyCell(a.valorAnterior(), bodyFont, ORANGE_SOFT));
                    hist.addCell(criarBodyCell(a.valorNovo(), bodyFont, GREEN_SOFT));
                }
            }
        }

        doc.add(hist);
    }

    private void adicionarBlocoAssinaturas(Document doc, RotinaSemanal r) throws DocumentException {
        PdfPTable sig = new PdfPTable(2);
        sig.setWidthPercentage(100);
        sig.setSpacingBefore(18);

        Font lineFont = FontFactory.getFont(FontFactory.HELVETICA, 8, TEXT_MUTED);
        Font nameFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8.5f, TEXT_MAIN);

        sig.addCell(criarAssinaturaCell(r.getUsuario().getNome(), formatarFuncao(r.getUsuario().getFuncao()), lineFont, nameFont));
        sig.addCell(criarAssinaturaCell("Diretoria de Ensino", "Ciência e Acompanhamento", lineFont, nameFont));
        doc.add(sig);
    }

    private PdfPCell criarAssinaturaCell(String nome, String cargo, Font lineFont, Font nameFont) {
        Paragraph p = new Paragraph();
        p.setAlignment(Element.ALIGN_CENTER);
        p.add(new Chunk("____________________________________________________\n", lineFont));
        p.add(new Chunk(nome + "\n", nameFont));
        p.add(new Chunk(cargo, lineFont));
        PdfPCell c = new PdfPCell(p);
        c.setBorder(Rectangle.NO_BORDER);
        c.setPaddingTop(14);
        c.setHorizontalAlignment(Element.ALIGN_CENTER);
        return c;
    }

    private PdfPCell criarMetaCell(String label, String valor, Font labelFont, Font valFont) {
        Paragraph p = new Paragraph();
        p.add(new Chunk(label + "\n", labelFont));
        p.add(new Chunk(valor != null ? valor : "—", valFont));
        PdfPCell c = new PdfPCell(p);
        c.setBackgroundColor(ZEBRA);
        c.setBorderColor(BORDER);
        c.setPadding(6);
        return c;
    }

    private PdfPCell criarBodyCell(String text, Font font, Color bg) {
        PdfPCell c = new PdfPCell(new Phrase(text != null ? text : "—", font));
        c.setBackgroundColor(bg);
        c.setBorderColor(BORDER);
        c.setPadding(5);
        c.setVerticalAlignment(Element.ALIGN_TOP);
        return c;
    }

    private String formatarFuncao(Funcao funcao) {
        if (funcao == Funcao.COORDENADOR) return "Coordenador";
        if (funcao == Funcao.SUPERVISOR) return "Supervisor";
        return "—";
    }

    private String formatarDia(DiaSemana dia) {
        return switch (dia) {
            case SEGUNDA -> "Segunda-feira";
            case TERCA -> "Terça-feira";
            case QUARTA -> "Quarta-feira";
            case QUINTA -> "Quinta-feira";
            case SEXTA -> "Sexta-feira";
        };
    }

    private String formatarTurno(Turno turno) {
        return turno == Turno.MATUTINO ? "Matutino" : "Vespertino";
    }

    private String formatarAcao(TipoAcao acao) {
        return switch (acao) {
            case ACOMPANHAMENTO -> "Acompanhamento";
            case FORMACAO -> "Formação";
            case PLANEJAMENTO -> "Planejamento";
            case REUNIAO -> "Reunião";
        };
    }

    private String formatarDeslocamento(Deslocamento d) {
        return d == Deslocamento.APLICA ? "Aplica" : "Não se aplica";
    }

    private static class RodapeInstitucionalEvent extends PdfPageEventHelper {
        private final String emitidoEm;
        private final String emitidoPor;
        private PdfTemplate totalPaginas;
        private BaseFont baseFont;

        RodapeInstitucionalEvent(String emitidoEm, String emitidoPor) {
            this.emitidoEm = emitidoEm;
            this.emitidoPor = emitidoPor != null ? emitidoPor : "Sistema";
        }

        @Override
        public void onOpenDocument(PdfWriter writer, Document document) {
            totalPaginas = writer.getDirectContent().createTemplate(30, 14);
            try {
                baseFont = BaseFont.createFont(BaseFont.HELVETICA, BaseFont.WINANSI, BaseFont.NOT_EMBEDDED);
            } catch (Exception ignored) {}
        }

        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            if (baseFont == null) return;
            PdfContentByte cb = writer.getDirectContent();
            float y = document.bottom() - 18;
            float left = document.left();
            float right = document.right();

            cb.setColorStroke(BORDER);
            cb.setLineWidth(0.75f);
            cb.moveTo(left, y + 11);
            cb.lineTo(right, y + 11);
            cb.stroke();

            cb.beginText();
            cb.setFontAndSize(baseFont, 7.5f);
            cb.setColorFill(TEXT_MUTED);
            cb.showTextAligned(
                Element.ALIGN_LEFT,
                "Diretoria de Ensino — Gestão de Rotinas Semanais · Emitido em " + emitidoEm + " por " + emitidoPor,
                left, y, 0
            );
            String pageLabel = "Página " + writer.getPageNumber() + " de ";
            float labelWidth = baseFont.getWidthPoint(pageLabel, 7.5f);
            cb.showTextAligned(Element.ALIGN_RIGHT, pageLabel, right - 22, y, 0);
            cb.endText();

            cb.addTemplate(totalPaginas, right - 20, y);
        }

        @Override
        public void onCloseDocument(PdfWriter writer, Document document) {
            if (baseFont == null) return;
            totalPaginas.beginText();
            totalPaginas.setFontAndSize(baseFont, 7.5f);
            totalPaginas.setColorFill(TEXT_MUTED);
            totalPaginas.showText(String.valueOf(writer.getPageNumber() - 1));
            totalPaginas.endText();
        }
    }
}
