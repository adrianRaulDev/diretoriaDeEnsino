package com.sistema.rotinas.controller;

import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.dto.admin.*;
import com.sistema.rotinas.service.AdminService;
import com.sistema.rotinas.service.CoordenacaoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;
    private final CoordenacaoService coordenacaoService;

    @GetMapping("/coordenacoes")
    public ResponseEntity<List<CoordenacaoResponse>> listarCoordenacoes() {
        return ResponseEntity.ok(coordenacaoService.listarTodas());
    }

    @PostMapping("/coordenacoes")
    public ResponseEntity<CoordenacaoResponse> criarCoordenacao(@RequestBody @Valid CoordenacaoRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(coordenacaoService.criar(req));
    }

    @PutMapping("/coordenacoes/{coordenacaoId}")
    public ResponseEntity<CoordenacaoResponse> atualizarCoordenacao(
        @PathVariable UUID coordenacaoId,
        @RequestBody @Valid CoordenacaoRequest req
    ) {
        return ResponseEntity.ok(coordenacaoService.atualizar(coordenacaoId, req));
    }

    @DeleteMapping("/coordenacoes/{coordenacaoId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> excluirCoordenacao(
        @PathVariable UUID coordenacaoId,
        @AuthenticationPrincipal Usuario admin
    ) {
        coordenacaoService.excluir(coordenacaoId, admin);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/usuarios")
    public ResponseEntity<List<UsuarioResponse>> listarUsuarios() {
        return ResponseEntity.ok(adminService.listarUsuarios());
    }

    @PostMapping("/usuarios")
    public ResponseEntity<UsuarioResponse> criarUsuario(@RequestBody @Valid UsuarioCreateRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminService.criarUsuario(req));
    }

    @PutMapping("/usuarios/{usuarioId}")
    public ResponseEntity<UsuarioResponse> atualizarUsuario(
        @PathVariable UUID usuarioId,
        @RequestBody @Valid UsuarioUpdateRequest req
    ) {
        return ResponseEntity.ok(adminService.atualizarUsuario(usuarioId, req));
    }

    @PatchMapping("/usuarios/{usuarioId}/senha")
    public ResponseEntity<Void> resetarSenha(
        @PathVariable UUID usuarioId,
        @RequestBody @Valid ResetSenhaRequest req
    ) {
        adminService.resetarSenha(usuarioId, req.novaSenha());
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/usuarios/{usuarioId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> excluirUsuario(
        @PathVariable UUID usuarioId,
        @AuthenticationPrincipal Usuario admin
    ) {
        adminService.excluirUsuario(usuarioId, admin);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/usuarios/{usuarioId}/escolas")
    public ResponseEntity<UsuarioResponse> vincularEscolas(
        @PathVariable UUID usuarioId,
        @RequestBody @Valid VincularEscolasRequest req
    ) {
        return ResponseEntity.ok(adminService.vincularEscolas(usuarioId, req.escolasIds()));
    }

    @GetMapping("/escolas")
    public ResponseEntity<List<EscolaResponse>> listarEscolas() {
        return ResponseEntity.ok(adminService.listarEscolas());
    }

    @PostMapping("/escolas")
    public ResponseEntity<EscolaResponse> criarEscola(@RequestBody @Valid EscolaRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminService.criarEscola(req));
    }

    @PutMapping("/escolas/{escolaId}")
    public ResponseEntity<EscolaResponse> atualizarEscola(
        @PathVariable UUID escolaId,
        @RequestBody @Valid EscolaUpdateRequest req
    ) {
        return ResponseEntity.ok(adminService.atualizarEscola(escolaId, req));
    }

    @DeleteMapping("/escolas/{escolaId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> excluirEscola(
        @PathVariable UUID escolaId,
        @AuthenticationPrincipal Usuario admin
    ) {
        adminService.excluirEscola(escolaId, admin);
        return ResponseEntity.noContent().build();
    }

    // ---- Recuperação de senha ----

    @GetMapping("/recuperacoes-senha")
    public ResponseEntity<List<RecuperacaoSenhaResponse>> listarRecuperacoesSenha() {
        return ResponseEntity.ok(adminService.listarRecuperacoesSenha());
    }

    @PostMapping("/recuperacoes-senha/{id}/aprovar")
    public ResponseEntity<RecuperacaoSenhaResponse> aprovarRecuperacaoSenha(
        @PathVariable UUID id,
        @AuthenticationPrincipal Usuario admin
    ) {
        return ResponseEntity.ok(adminService.aprovarRecuperacaoSenha(id, admin));
    }

    @PostMapping("/recuperacoes-senha/{id}/recusar")
    public ResponseEntity<Void> recusarRecuperacaoSenha(
        @PathVariable UUID id,
        @RequestBody(required = false) RecusarSolicitacaoRequest req,
        @AuthenticationPrincipal Usuario admin
    ) {
        adminService.recusarRecuperacaoSenha(id, req != null ? req.motivo() : null, admin);
        return ResponseEntity.noContent().build();
    }
}
