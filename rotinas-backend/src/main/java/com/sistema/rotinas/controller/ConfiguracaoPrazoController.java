package com.sistema.rotinas.controller;

import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.dto.configuracao.ConfiguracaoPrazoRequest;
import com.sistema.rotinas.dto.configuracao.ConfiguracaoPrazoResponse;
import com.sistema.rotinas.service.ConfiguracaoPrazoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/configuracoes/prazo")
@RequiredArgsConstructor
public class ConfiguracaoPrazoController {

    private final ConfiguracaoPrazoService service;

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO')")
    public ResponseEntity<ConfiguracaoPrazoResponse> obter() {
        return ResponseEntity.ok(service.obterAtual());
    }

    @PutMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO')")
    public ResponseEntity<ConfiguracaoPrazoResponse> atualizar(
        @RequestBody @Valid ConfiguracaoPrazoRequest request,
        @AuthenticationPrincipal Usuario diretor
    ) {
        return ResponseEntity.ok(service.atualizar(request, diretor));
    }
}
