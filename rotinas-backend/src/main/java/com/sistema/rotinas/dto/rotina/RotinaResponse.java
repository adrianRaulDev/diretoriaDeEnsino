package com.sistema.rotinas.dto.rotina;

import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.StatusEdicao;
import com.sistema.rotinas.domain.enums.StatusRotina;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record RotinaResponse(
    UUID id,
    UUID usuarioId,
    String responsavelNome,
    Funcao funcao,
    LocalDate dataInicioSemana,
    LocalDateTime prazoLimite,
    StatusRotina status,
    String statusLabel,
    String justificativaAtraso,
    String justificativaPdfNome,
    Long justificativaPdfTamanho,
    LocalDateTime dataEnvio,
    LocalDateTime dataLiberacao,
    boolean editada,
    int versaoAtual,
    LocalDateTime ultimaEdicaoEm,
    StatusEdicao statusEdicao,
    String motivoSolicitacaoEdicao,
    String motivoRecusaEdicao,
    List<ItemRotaResponse> itens
) {}
