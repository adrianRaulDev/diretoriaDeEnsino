package com.sistema.rotinas.dto.auth;

import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;

import java.util.UUID;

public record LoginResponse(
    String token,
    UUID id,
    String nome,
    String email,
    Perfil perfil,
    Funcao funcao,
    UUID coordenacaoId,
    String coordenacaoNome,
    boolean precisaTrocarSenha,
    boolean ocultarAlertaTrocaSenha
) {}
