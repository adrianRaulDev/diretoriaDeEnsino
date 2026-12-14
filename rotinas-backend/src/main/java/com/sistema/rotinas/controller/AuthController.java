package com.sistema.rotinas.controller;

import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.dto.auth.AlterarSenhaRequest;
import com.sistema.rotinas.dto.auth.EsqueciSenhaRequest;
import com.sistema.rotinas.dto.auth.LoginRequest;
import com.sistema.rotinas.dto.auth.LoginResponse;
import com.sistema.rotinas.exception.BusinessException;
import com.sistema.rotinas.repository.UsuarioRepository;
import com.sistema.rotinas.security.JwtService;
import com.sistema.rotinas.service.AdminService;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final AdminService adminService;
    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;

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
            usuario.getFuncao(),
            usuario.getCoordenacao() != null ? usuario.getCoordenacao().getId() : null,
            usuario.getCoordenacaoNomeSeguro(),
            Boolean.TRUE.equals(usuario.getPrecisaTrocarSenha()),
            Boolean.TRUE.equals(usuario.getOcultarAlertaTrocaSenha())
        ));
    }

    @PostMapping("/esqueci-senha")
    public ResponseEntity<Map<String, String>> esqueciSenha(@RequestBody @Valid EsqueciSenhaRequest request) {
        adminService.solicitarRecuperacaoSenha(request);
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(Map.of(
                "message",
                "Solicitação enviada ao administrador! Assim que aprovada, sua senha será redefinida para 12345678."
            ));
    }

    @PatchMapping("/alterar-senha")
    public ResponseEntity<Map<String, String>> alterarPropriaSenha(
        @RequestBody @Valid AlterarSenhaRequest request,
        @AuthenticationPrincipal Usuario principal
    ) {
        Usuario usuario = usuarioRepository.findById(principal.getId())
            .orElseThrow(() -> new EntityNotFoundException("Usuário não encontrado."));

        if (!passwordEncoder.matches(request.senhaAtual(), usuario.getSenhaHash())) {
            throw new BusinessException("A senha atual informada está incorreta.");
        }

        usuario.setSenhaHash(passwordEncoder.encode(request.novaSenha()));
        usuario.setPrecisaTrocarSenha(false);
        usuario.setOcultarAlertaTrocaSenha(false);
        usuarioRepository.save(usuario);
        return ResponseEntity.ok(Map.of("message", "Senha alterada com sucesso."));
    }

    @PatchMapping("/ocultar-alerta-senha")
    public ResponseEntity<Void> ocultarAlertaTrocaSenha(@AuthenticationPrincipal Usuario principal) {
        Usuario usuario = usuarioRepository.findById(principal.getId())
            .orElseThrow(() -> new EntityNotFoundException("Usuário não encontrado."));

        usuario.setOcultarAlertaTrocaSenha(true);
        usuarioRepository.save(usuario);
        return ResponseEntity.noContent().build();
    }
}
