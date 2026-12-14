package com.sistema.rotinas.dto.admin;

import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record UsuarioUpdateRequest(
    @NotBlank String nome,
    @NotNull Perfil perfil,
    Funcao funcao,
    UUID coordenacaoId,
    String divisao,
    @NotNull Boolean ativo
) {}
