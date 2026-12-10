package com.sistema.rotinas.controller;

import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.enums.StatusRotina;
import com.sistema.rotinas.repository.RotinaSemanalRepository;
import com.sistema.rotinas.service.RelatorioExcelService;
import com.sistema.rotinas.service.RelatorioPdfService;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/relatorios")
@PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO')")
@RequiredArgsConstructor
public class RelatorioController {

    private static final MediaType XLSX_MEDIA_TYPE = MediaType.parseMediaType(
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );

    private final RotinaSemanalRepository rotinaRepo;
    private final RelatorioPdfService pdfService;
    private final RelatorioExcelService excelService;

    @GetMapping("/rotina/{rotinaId}/pdf")
    public ResponseEntity<byte[]> baixarRelatorioIndividualPdf(@PathVariable UUID rotinaId) {
        RotinaSemanal rotina = buscarRotina(rotinaId);
        byte[] pdf = pdfService.gerarRelatorioRotinas(
            List.of(rotina),
            "Relatório Individual de Rotina Semanal"
        );
        return fileResponse(pdf, MediaType.APPLICATION_PDF, "rotina-" + rotina.getDataInicioSemana() + ".pdf");
    }

    @GetMapping("/rotina/{rotinaId}/excel")
    public ResponseEntity<byte[]> baixarRelatorioIndividualExcel(@PathVariable UUID rotinaId) {
        RotinaSemanal rotina = buscarRotina(rotinaId);
        byte[] xlsx = excelService.gerarRelatorioRotinas(
            List.of(rotina),
            "Rotina " + rotina.getDataInicioSemana()
        );
        return fileResponse(xlsx, XLSX_MEDIA_TYPE, "rotina-" + rotina.getDataInicioSemana() + ".xlsx");
    }

    @GetMapping("/geral/pdf")
    public ResponseEntity<byte[]> baixarRelatorioGeralPdf(
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicioSemana
    ) {
        LocalDate segunda = normalizarSegunda(dataInicioSemana);
        List<RotinaSemanal> rotinas = buscarRotinasEntregues(segunda);
        byte[] pdf = pdfService.gerarRelatorioRotinas(
            rotinas,
            "Relatório Geral de Rotinas - Semana " + segunda
        );
        return fileResponse(pdf, MediaType.APPLICATION_PDF, "relatorio-geral-" + segunda + ".pdf");
    }

    @GetMapping("/geral/excel")
    public ResponseEntity<byte[]> baixarRelatorioGeralExcel(
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicioSemana
    ) {
        LocalDate segunda = normalizarSegunda(dataInicioSemana);
        List<RotinaSemanal> rotinas = buscarRotinasEntregues(segunda);
        byte[] xlsx = excelService.gerarRelatorioRotinas(
            rotinas,
            "Geral " + segunda
        );
        return fileResponse(xlsx, XLSX_MEDIA_TYPE, "relatorio-geral-" + segunda + ".xlsx");
    }

    private RotinaSemanal buscarRotina(UUID rotinaId) {
        return rotinaRepo.findDetailedById(rotinaId)
            .orElseThrow(() -> new EntityNotFoundException("Rotina não encontrada."));
    }

    private List<RotinaSemanal> buscarRotinasEntregues(LocalDate segundaFeira) {
        return rotinaRepo.findByDataInicioSemanaAndStatusInOrderByUsuarioNomeAsc(
            segundaFeira,
            List.of(StatusRotina.ENTREGUE_NO_PRAZO, StatusRotina.ENTREGUE_FORA_DO_PRAZO)
        );
    }

    private LocalDate normalizarSegunda(LocalDate data) {
        return data.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    private ResponseEntity<byte[]> fileResponse(byte[] bytes, MediaType mediaType, String filename) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(mediaType);
        headers.setContentDisposition(ContentDisposition.attachment().filename(filename).build());
        return ResponseEntity.ok().headers(headers).body(bytes);
    }
}
