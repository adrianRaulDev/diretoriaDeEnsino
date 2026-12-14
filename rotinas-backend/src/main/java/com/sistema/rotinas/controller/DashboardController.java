package com.sistema.rotinas.controller;

import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.dto.dashboard.DashboardSemanalResponse;
import com.sistema.rotinas.dto.dashboard.VisitasEscolaMesProjection;
import com.sistema.rotinas.service.DashboardService;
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
@RequestMapping("/api/dashboard")
@PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO', 'COORDENADOR')")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/semanal")
    public ResponseEntity<DashboardSemanalResponse> resumoSemanal(
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dataInicioSemana,
        @RequestParam(required = false) UUID coordenacaoId,
        @AuthenticationPrincipal Usuario usuario
    ) {
        return ResponseEntity.ok(dashboardService.obterResumoSemanal(dataInicioSemana, coordenacaoId, usuario));
    }

    @GetMapping("/visitas-mensais")
    public ResponseEntity<List<VisitasEscolaMesProjection>> visitasMensais(
        @RequestParam int mes,
        @RequestParam int ano,
        @RequestParam(required = false) UUID coordenacaoId,
        @AuthenticationPrincipal Usuario usuario
    ) {
        return ResponseEntity.ok(dashboardService.obterVisitasMensais(mes, ano, coordenacaoId, usuario));
    }
}
