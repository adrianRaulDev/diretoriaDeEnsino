package com.sistema.rotinas.dto.admin;

import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;
import com.sistema.rotinas.domain.enums.StatusSolicitacao;

import java.time.LocalDateTime;
import java.util.UUID;

public record SolicitacaoAcessoResponse(
    UUID id,
    String nome,
    String email,
    Perfil perfilSolicitado,
    Funcao funcaoSolicitada,
    UUID coordenacaoSolicitadaId,
    String coordenacaoSolicitadaNome,
    String divisaoSolicitada,
    String observacao,
    StatusSolicitacao status,
    String motivoRecusa,
    LocalDateTime criadoEm,
    LocalDateTime analisadoEm
) {}
