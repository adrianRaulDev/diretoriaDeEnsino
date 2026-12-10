package com.sistema.rotinas.controller;

import com.sistema.rotinas.dto.admin.*;
import com.sistema.rotinas.service.AdminService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;

    @GetMapping("/usuarios")
    public ResponseEntity<List<UsuarioResponse>> listarUsuarios() {
        return ResponseEntity.ok(adminService.listarUsuarios());
    }

    @PostMapping("/usuarios")
    public ResponseEntity<UsuarioResponse> criarUsuario(@RequestBody @Valid UsuarioCreateRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminService.criarUsuario(req));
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
}
