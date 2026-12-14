package com.sistema.rotinas.controller;

import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.dto.admin.CoordenacaoResponse;
import com.sistema.rotinas.dto.coordenacao.EnviarBlocoRequest;
import com.sistema.rotinas.dto.coordenacao.EnvioBlocoResponse;
import com.sistema.rotinas.dto.coordenacao.PrazoInternoRequest;
import com.sistema.rotinas.service.CoordenacaoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/coordenacoes")
@RequiredArgsConstructor
public class CoordenacaoController {

    private final CoordenacaoService coordenacaoService;

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'DIRETOR_ENSINO', 'COORDENADOR')")
    public ResponseEntity<List<CoordenacaoResponse>> listar(@AuthenticationPrincipal Usuario usuario) {
        if (usuario.isCoordenador()) {
            return ResponseEntity.ok(List.of(coordenacaoService.obterMinhaCoordenacao(usuario)));
        }
        return ResponseEntity.ok(coordenacaoService.listarTodas());
    }

    @GetMapping("/minha")
    @PreAuthorize("hasRole('COORDENADOR')")
    public ResponseEntity<CoordenacaoResponse> minhaCoordenacao(@AuthenticationPrincipal Usuario usuario) {
        return ResponseEntity.ok(coordenacaoService.obterMinhaCoordenacao(usuario));
    }

    @PutMapping("/minha/prazo-interno")
    @PreAuthorize("hasRole('COORDENADOR')")
    public ResponseEntity<CoordenacaoResponse> atualizarPrazoInterno(
        @AuthenticationPrincipal Usuario usuario,
        @RequestBody @Valid PrazoInternoRequest request
    ) {
        return ResponseEntity.ok(coordenacaoService.atualizarPrazoInterno(usuario, request));
    }

    @PostMapping("/minha/enviar-bloco")
    @PreAuthorize("hasRole('COORDENADOR')")
    public ResponseEntity<EnvioBlocoResponse> enviarMeuBloco(
        @AuthenticationPrincipal Usuario usuario,
        @RequestBody @Valid EnviarBlocoRequest request
    ) {
        return ResponseEntity.ok(coordenacaoService.enviarBlocoParaDiretor(null, usuario, request));
    }

    @PostMapping("/{coordenacaoId}/enviar-bloco")
    @PreAuthorize("hasAnyRole('ADMIN', 'COORDENADOR')")
    public ResponseEntity<EnvioBlocoResponse> enviarBlocoPorId(
        @PathVariable UUID coordenacaoId,
        @AuthenticationPrincipal Usuario usuario,
        @RequestBody @Valid EnviarBlocoRequest request
    ) {
        return ResponseEntity.ok(coordenacaoService.enviarBlocoParaDiretor(coordenacaoId, usuario, request));
    }
}
