package com.sistema.rotinas.dto.admin;

import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.Set;
import java.util.UUID;

public record UsuarioCreateRequest(
    @NotBlank String nome,
    @NotBlank @Email String email,
    @NotBlank @Size(min = 6) String senha,
    @NotNull Perfil perfil,
    Funcao funcao,
    UUID coordenacaoId,
    String divisao,
    Set<UUID> escolasIds
) {}
