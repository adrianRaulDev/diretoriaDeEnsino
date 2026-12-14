package com.sistema.rotinas.dto.rotina;

import com.sistema.rotinas.domain.enums.StatusEdicao;
import com.sistema.rotinas.domain.enums.StatusRotina;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

public record MeuHistoricoRotinaItemResponse(
    UUID id,
    LocalDate dataInicioSemana,
    LocalDateTime prazoLimite,
    StatusRotina status,
    String statusLabel,
    LocalDateTime dataEnvio,
    LocalDateTime dataEnvioCoordenacao,
    boolean editada,
    int versaoAtual,
    LocalDateTime ultimaEdicaoEm,
    StatusEdicao statusEdicao,
    String motivoSolicitacaoEdicao,
    String justificativaAtraso,
    String justificativaPdfNome,
    int totalTurnos,
    long totalVisitasCampo
) {}
