package com.sistema.rotinas.dto.auth;

import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record SolicitacaoAcessoRequest(
    @NotBlank String nome,
    @NotBlank @Email String email,
    @NotBlank @Size(min = 6, message = "A senha deve ter pelo menos 6 caracteres.") String senha,
    @NotNull Perfil perfilSolicitado,
    Funcao funcaoSolicitada,
    UUID coordenacaoId,
    String divisaoSolicitada,
    String observacao
) {}
