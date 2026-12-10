package com.sistema.rotinas.controller;

import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.dto.admin.EscolaResponse;
import com.sistema.rotinas.dto.rotina.RotinaResponse;
import com.sistema.rotinas.dto.rotina.SalvarRascunhoRequest;
import com.sistema.rotinas.dto.rotina.SolicitarReaberturaRequest;
import com.sistema.rotinas.service.RotinaService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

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

    @PostMapping("/{rotinaId}/solicitar-reabertura")
    @PreAuthorize("hasAnyRole('SUPERVISOR', 'ADMIN')")
    public ResponseEntity<Void> solicitarReabertura(
        @PathVariable UUID rotinaId,
        @AuthenticationPrincipal Usuario usuario,
        @RequestBody @Valid SolicitarReaberturaRequest request
    ) {
        rotinaService.solicitarReabertura(rotinaId, usuario, request.justificativa());
        return ResponseEntity.noContent().build();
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
}
