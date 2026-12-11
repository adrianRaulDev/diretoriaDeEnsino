package com.sistema.rotinas.controller;

import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.StatusRotina;
import com.sistema.rotinas.dto.admin.EscolaResponse;
import com.sistema.rotinas.dto.rotina.*;
import com.sistema.rotinas.service.RotinaService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/rotinas")
@RequiredArgsConstructor
public class RotinaController {

    private final RotinaService rotinaService;

    @GetMapping("/minhas-escolas")
    @PreAuthorize("hasAnyRole('SUPERVISOR', 'ADMIN')")
    public ResponseEntity<List<EscolaResponse>> listarMinhasEscolas(
        @AuthenticationPrincipal Usuario usuario
    ) {
        return ResponseEntity.ok(rotinaService.listarMinhasEscolas(usuario));
    }

    @GetMapping("/minha-semana")
    @PreAuthorize("hasAnyRole('SUPERVISOR', 'ADMIN')")
    public ResponseEntity<RotinaResponse> buscarOuCriarSemana(
        @AuthenticationPrincipal Usuario usuario,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicioSemana
    ) {
        return ResponseEntity.ok(rotinaService.buscarOuCriarRascunho(usuario, dataInicioSemana));
    }

    @GetMapping("/meu-historico")
    @PreAuthorize("hasAnyRole('SUPERVISOR', 'ADMIN')")
    public ResponseEntity<List<MeuHistoricoRotinaItemResponse>> listarMeuHistorico(
        @AuthenticationPrincipal Usuario usuario,
        @RequestParam(required = false) Integer ano,
        @RequestParam(required = false) StatusRotina status
    ) {
        return ResponseEntity.ok(rotinaService.listarMeuHistorico(usuario, ano, status));
    }

    @GetMapping("/{rotinaId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO', 'SUPERVISOR')")
    public ResponseEntity<RotinaResponse> buscarPorId(
        @PathVariable UUID rotinaId,
        @AuthenticationPrincipal Usuario usuario
    ) {
        return ResponseEntity.ok(rotinaService.buscarDetalhada(rotinaId, usuario));
    }

    @PutMapping("/{rotinaId}/rascunho")
    @PreAuthorize("hasAnyRole('SUPERVISOR', 'ADMIN')")
    public ResponseEntity<RotinaResponse> salvarRascunho(
        @PathVariable UUID rotinaId,
        @AuthenticationPrincipal Usuario usuario,
        @RequestBody @Valid SalvarRascunhoRequest request
    ) {
        return ResponseEntity.ok(rotinaService.salvarRascunho(rotinaId, usuario, request));
    }

    @PostMapping("/{rotinaId}/enviar")
    @PreAuthorize("hasAnyRole('SUPERVISOR', 'ADMIN')")
    public ResponseEntity<RotinaResponse> enviar(
        @PathVariable UUID rotinaId,
        @AuthenticationPrincipal Usuario usuario
    ) {
        return ResponseEntity.ok(rotinaService.enviarRotina(rotinaId, usuario));
    }

    @PostMapping(value = "/{rotinaId}/solicitar-reabertura", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasAnyRole('SUPERVISOR', 'ADMIN')")
    public ResponseEntity<Void> solicitarReaberturaJson(
        @PathVariable UUID rotinaId,
        @AuthenticationPrincipal Usuario usuario,
        @RequestBody @Valid SolicitarReaberturaRequest request
    ) {
        rotinaService.solicitarReabertura(rotinaId, usuario, request.justificativa());
        return ResponseEntity.noContent().build();
    }

    @PostMapping(value = "/{rotinaId}/solicitar-reabertura", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('SUPERVISOR', 'ADMIN')")
    public ResponseEntity<Void> solicitarReaberturaMultipart(
        @PathVariable UUID rotinaId,
        @AuthenticationPrincipal Usuario usuario,
        @RequestParam("justificativa") String justificativa,
        @RequestPart(value = "arquivo", required = false) MultipartFile arquivo
    ) {
        rotinaService.solicitarReaberturaComPdf(rotinaId, usuario, justificativa, arquivo);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{rotinaId}/justificativa-pdf")
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO', 'SUPERVISOR')")
    public ResponseEntity<byte[]> baixarJustificativaPdf(
        @PathVariable UUID rotinaId,
        @AuthenticationPrincipal Usuario usuario
    ) {
        RotinaService.PdfAnexoDownload pdf = rotinaService.baixarJustificativaPdf(rotinaId, usuario);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(
            ContentDisposition.inline()
                .filename(pdf.nomeArquivo(), StandardCharsets.UTF_8)
                .build()
        );
        return ResponseEntity.ok().headers(headers).body(pdf.dados());
    }

    @PostMapping("/{rotinaId}/liberar-atraso")
    @PreAuthorize("hasAnyRole('DIRETOR_ENSINO', 'ADMIN')")
    public ResponseEntity<Void> liberarAtraso(
        @PathVariable UUID rotinaId,
        @AuthenticationPrincipal Usuario diretor
    ) {
        rotinaService.liberarEnvioEmAtraso(rotinaId, diretor);
        return ResponseEntity.noContent().build();
    }

    // ---- Edição pós-envio e histórico de versões ----

    @PostMapping("/{rotinaId}/solicitar-edicao")
    @PreAuthorize("hasAnyRole('SUPERVISOR', 'ADMIN')")
    public ResponseEntity<RotinaResponse> solicitarEdicao(
        @PathVariable UUID rotinaId,
        @AuthenticationPrincipal Usuario usuario,
        @RequestBody @Valid SolicitarEdicaoRequest request
    ) {
        return ResponseEntity.ok(rotinaService.solicitarEdicao(rotinaId, usuario, request.motivo()));
    }

    @PostMapping("/{rotinaId}/aprovar-edicao")
    @PreAuthorize("hasAnyRole('DIRETOR_ENSINO', 'ADMIN')")
    public ResponseEntity<Void> aprovarEdicao(
        @PathVariable UUID rotinaId,
        @AuthenticationPrincipal Usuario diretor
    ) {
        rotinaService.aprovarEdicao(rotinaId, diretor);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{rotinaId}/recusar-edicao")
    @PreAuthorize("hasAnyRole('DIRETOR_ENSINO', 'ADMIN')")
    public ResponseEntity<Void> recusarEdicao(
        @PathVariable UUID rotinaId,
        @AuthenticationPrincipal Usuario diretor,
        @RequestBody(required = false) RecusarEdicaoRequest request
    ) {
        rotinaService.recusarEdicao(rotinaId, diretor, request != null ? request.motivo() : null);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{rotinaId}/concluir-edicao")
    @PreAuthorize("hasAnyRole('SUPERVISOR', 'ADMIN')")
    public ResponseEntity<RotinaResponse> concluirEdicao(
        @PathVariable UUID rotinaId,
        @AuthenticationPrincipal Usuario usuario,
        @RequestBody @Valid SalvarRascunhoRequest request
    ) {
        return ResponseEntity.ok(rotinaService.concluirEdicao(rotinaId, usuario, request));
    }

    @GetMapping("/{rotinaId}/versoes")
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO', 'SUPERVISOR')")
    public ResponseEntity<List<RotinaVersaoResponse>> listarVersoes(
        @PathVariable UUID rotinaId,
        @AuthenticationPrincipal Usuario usuario
    ) {
        return ResponseEntity.ok(rotinaService.listarVersoes(rotinaId, usuario));
    }
}
