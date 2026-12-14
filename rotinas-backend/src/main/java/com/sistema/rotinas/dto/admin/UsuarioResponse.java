package com.sistema.rotinas.dto.admin;

import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;

import java.util.Set;
import java.util.UUID;

public record UsuarioResponse(
    UUID id,
    String nome,
    String email,
    Perfil perfil,
    Funcao funcao,
    UUID coordenacaoId,
    String coordenacaoNome,
    String divisao,
    Boolean ativo,
    Set<EscolaResponse> escolas
) {}
