package com.sistema.rotinas.controller;

import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.dto.auth.LoginRequest;
import com.sistema.rotinas.dto.auth.LoginResponse;
import com.sistema.rotinas.dto.auth.SolicitacaoAcessoRequest;
import com.sistema.rotinas.security.JwtService;
import com.sistema.rotinas.service.AdminService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final AdminService adminService;

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@RequestBody @Valid LoginRequest request) {
        String emailNormalizado = request.email().trim().toLowerCase();
        Authentication auth = authenticationManager.authenticate(
            new UsernamePasswordAuthenticationToken(emailNormalizado, request.senha())
        );

        Usuario usuario = (Usuario) auth.getPrincipal();
        String token = jwtService.gerarToken(usuario);

        return ResponseEntity.ok(new LoginResponse(
            token,
            usuario.getId(),
            usuario.getNome(),
            usuario.getEmail(),
            usuario.getPerfil(),
            usuario.getFuncao()
        ));
    }

    @PostMapping("/solicitar-acesso")
    public ResponseEntity<Map<String, String>> solicitarAcesso(@RequestBody @Valid SolicitacaoAcessoRequest request) {
        adminService.registrarSolicitacaoAcesso(request);
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(Map.of("message", "Solicitação registrada! Aguarde a aprovação do administrador."));
    }
}
