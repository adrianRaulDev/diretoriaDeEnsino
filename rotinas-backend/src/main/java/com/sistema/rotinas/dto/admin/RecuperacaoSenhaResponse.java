package com.sistema.rotinas.dto.admin;

import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;
import com.sistema.rotinas.domain.enums.StatusSolicitacao;

import java.time.LocalDateTime;
import java.util.UUID;

public record RecuperacaoSenhaResponse(
    UUID id,
    UUID usuarioId,
    String usuarioNome,
    String usuarioEmail,
    Perfil usuarioPerfil,
    Funcao usuarioFuncao,
    String coordenacaoNome,
    String observacao,
    StatusSolicitacao status,
    String motivoRecusa,
    String analisadoPorNome,
    LocalDateTime criadoEm,
    LocalDateTime analisadoEm
) {}
