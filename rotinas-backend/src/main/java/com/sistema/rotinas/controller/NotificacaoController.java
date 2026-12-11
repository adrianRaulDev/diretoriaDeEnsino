package com.sistema.rotinas.controller;

import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.dto.notificacao.NotificacaoResponse;
import com.sistema.rotinas.service.NotificacaoService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/notificacoes")
@RequiredArgsConstructor
public class NotificacaoController {

    private final NotificacaoService notificacaoService;

    @GetMapping
    public ResponseEntity<List<NotificacaoResponse>> listar(@AuthenticationPrincipal Usuario usuario) {
        return ResponseEntity.ok(notificacaoService.listarPorDestinatario(usuario.getId()));
    }

    @GetMapping("/nao-lidas/contagem")
    public ResponseEntity<Map<String, Long>> contarNaoLidas(@AuthenticationPrincipal Usuario usuario) {
        return ResponseEntity.ok(Map.of("total", notificacaoService.contarNaoLidas(usuario.getId())));
    }

    @PatchMapping("/{id}/lida")
    public ResponseEntity<Void> marcarComoLida(
        @PathVariable UUID id,
        @AuthenticationPrincipal Usuario usuario
    ) {
        notificacaoService.marcarComoLida(id, usuario.getId());
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/todas-lidas")
    public ResponseEntity<Void> marcarTodasComoLidas(@AuthenticationPrincipal Usuario usuario) {
        notificacaoService.marcarTodasComoLidas(usuario.getId());
        return ResponseEntity.noContent().build();
    }
}
