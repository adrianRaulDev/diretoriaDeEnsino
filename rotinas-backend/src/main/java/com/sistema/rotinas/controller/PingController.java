package com.sistema.rotinas.controller;

import com.sistema.rotinas.dto.relatorio.CoordenacaoOpcaoDto;
import com.sistema.rotinas.service.CoordenacaoService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PingController {

    private final CoordenacaoService coordenacaoService;

    @GetMapping("/ping")
    public ResponseEntity<Map<String, Object>> ping() {
        return ResponseEntity.ok(Map.of(
            "status", "UP",
            "timestamp", Instant.now().toString()
        ));
    }

    @GetMapping("/coordenacoes")
    public ResponseEntity<List<CoordenacaoOpcaoDto>> listarCoordenacoesAtivas() {
        return ResponseEntity.ok(coordenacaoService.listarAtivasPublicas());
    }
}
