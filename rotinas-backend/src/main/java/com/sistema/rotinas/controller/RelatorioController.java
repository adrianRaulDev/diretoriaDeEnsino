package com.sistema.rotinas.controller;

import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.StatusRotina;
import com.sistema.rotinas.domain.enums.TipoPeriodoRelatorio;
import com.sistema.rotinas.dto.relatorio.RelatorioPeriodoResumoResponse;
import com.sistema.rotinas.service.RelatorioService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/relatorios")
@RequiredArgsConstructor
public class RelatorioController {

    private static final MediaType XLSX_MEDIA_TYPE = MediaType.parseMediaType(
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );

    private final RelatorioService relatorioService;

    @GetMapping("/rotina/{rotinaId}/pdf")
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO', 'SUPERVISOR')")
    public ResponseEntity<byte[]> baixarRelatorioIndividualPdf(
        @PathVariable UUID rotinaId,
        @RequestParam(defaultValue = "false") boolean incluirHistorico,
        @AuthenticationPrincipal Usuario solicitante
    ) {
        var arq = relatorioService.gerarIndividual(rotinaId, "pdf", incluirHistorico, solicitante);
        return fileResponse(arq.bytes(), MediaType.APPLICATION_PDF, arq.filename());
    }

    @GetMapping("/rotina/{rotinaId}/excel")
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO', 'SUPERVISOR')")
    public ResponseEntity<byte[]> baixarRelatorioIndividualExcel(
        @PathVariable UUID rotinaId,
        @RequestParam(defaultValue = "false") boolean incluirHistorico,
        @AuthenticationPrincipal Usuario solicitante
    ) {
        var arq = relatorioService.gerarIndividual(rotinaId, "excel", incluirHistorico, solicitante);
        return fileResponse(arq.bytes(), XLSX_MEDIA_TYPE, arq.filename());
    }

    @GetMapping("/geral/pdf")
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO')")
    public ResponseEntity<byte[]> baixarRelatorioGeralPdf(
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicioSemana,
        @RequestParam(required = false) String divisao,
        @RequestParam(required = false) StatusRotina status,
        @RequestParam(defaultValue = "false") boolean apenasEditadas,
        @RequestParam(defaultValue = "false") boolean incluirHistorico,
        @AuthenticationPrincipal Usuario solicitante
    ) {
        var arq = relatorioService.gerarConsolidadoPeriodo(
            TipoPeriodoRelatorio.SEMANAL, null, null, dataInicioSemana, null,
            divisao, status, apenasEditadas, null, incluirHistorico, "pdf", solicitante
        );
        return fileResponse(arq.bytes(), MediaType.APPLICATION_PDF, arq.filename());
    }

    @GetMapping("/geral/excel")
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO')")
    public ResponseEntity<byte[]> baixarRelatorioGeralExcel(
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicioSemana,
        @RequestParam(required = false) String divisao,
        @RequestParam(required = false) StatusRotina status,
        @RequestParam(defaultValue = "false") boolean apenasEditadas,
        @RequestParam(defaultValue = "false") boolean incluirHistorico,
        @AuthenticationPrincipal Usuario solicitante
    ) {
        var arq = relatorioService.gerarConsolidadoPeriodo(
            TipoPeriodoRelatorio.SEMANAL, null, null, dataInicioSemana, null,
            divisao, status, apenasEditadas, null, incluirHistorico, "excel", solicitante
        );
        return fileResponse(arq.bytes(), XLSX_MEDIA_TYPE, arq.filename());
    }

    // ---- Novos endpoints flexíveis por período (Semanal, Mensal, Bimestre, Trimestre, Semestre, Anual, Personalizado) ----

    @GetMapping("/periodo/resumo")
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO')")
    public ResponseEntity<RelatorioPeriodoResumoResponse> obterResumoPeriodo(
        @RequestParam(defaultValue = "SEMANAL") TipoPeriodoRelatorio tipoPeriodo,
        @RequestParam(required = false) Integer ano,
        @RequestParam(required = false) Integer numeroPeriodo,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
        @RequestParam(required = false) String divisao,
        @RequestParam(required = false) StatusRotina status,
        @RequestParam(defaultValue = "false") boolean apenasEditadas,
        @RequestParam(required = false) UUID usuarioId
    ) {
        return ResponseEntity.ok(relatorioService.obterResumoPeriodo(
            tipoPeriodo, ano, numeroPeriodo, dataInicio, dataFim, divisao, status, apenasEditadas, usuarioId
        ));
    }

    @GetMapping("/periodo/pdf")
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO')")
    public ResponseEntity<byte[]> baixarPeriodoPdf(
        @RequestParam(defaultValue = "SEMANAL") TipoPeriodoRelatorio tipoPeriodo,
        @RequestParam(required = false) Integer ano,
        @RequestParam(required = false) Integer numeroPeriodo,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
        @RequestParam(required = false) String divisao,
        @RequestParam(required = false) StatusRotina status,
        @RequestParam(defaultValue = "false") boolean apenasEditadas,
        @RequestParam(required = false) UUID usuarioId,
        @RequestParam(defaultValue = "false") boolean incluirHistorico,
        @AuthenticationPrincipal Usuario solicitante
    ) {
        var arq = relatorioService.gerarConsolidadoPeriodo(
            tipoPeriodo, ano, numeroPeriodo, dataInicio, dataFim,
            divisao, status, apenasEditadas, usuarioId, incluirHistorico, "pdf", solicitante
        );
        return fileResponse(arq.bytes(), MediaType.APPLICATION_PDF, arq.filename());
    }

    @GetMapping("/periodo/excel")
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO')")
    public ResponseEntity<byte[]> baixarPeriodoExcel(
        @RequestParam(defaultValue = "SEMANAL") TipoPeriodoRelatorio tipoPeriodo,
        @RequestParam(required = false) Integer ano,
        @RequestParam(required = false) Integer numeroPeriodo,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicio,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataFim,
        @RequestParam(required = false) String divisao,
        @RequestParam(required = false) StatusRotina status,
        @RequestParam(defaultValue = "false") boolean apenasEditadas,
        @RequestParam(required = false) UUID usuarioId,
        @RequestParam(defaultValue = "false") boolean incluirHistorico,
        @AuthenticationPrincipal Usuario solicitante
    ) {
        var arq = relatorioService.gerarConsolidadoPeriodo(
            tipoPeriodo, ano, numeroPeriodo, dataInicio, dataFim,
            divisao, status, apenasEditadas, usuarioId, incluirHistorico, "excel", solicitante
        );
        return fileResponse(arq.bytes(), XLSX_MEDIA_TYPE, arq.filename());
    }

    private ResponseEntity<byte[]> fileResponse(byte[] bytes, MediaType mediaType, String filename) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(mediaType);
        headers.setContentDisposition(
            ContentDisposition.attachment().filename(filename, StandardCharsets.UTF_8).build()
        );
        return ResponseEntity.ok().headers(headers).body(bytes);
    }
}
