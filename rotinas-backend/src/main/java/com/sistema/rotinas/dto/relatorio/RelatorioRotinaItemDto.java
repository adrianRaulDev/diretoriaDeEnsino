package com.sistema.rotinas.dto.relatorio;

import com.sistema.rotinas.domain.enums.StatusRotina;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

public record RelatorioRotinaItemDto(
    UUID rotinaId,
    UUID usuarioId,
    String responsavel,
    String funcao,
    UUID coordenacaoId,
    String coordenacaoNome,
    String divisao,
    LocalDate dataInicioSemana,
    StatusRotina status,
    String statusLabel,
    LocalDateTime dataEnvio,
    boolean editada,
    int versaoAtual,
    long totalVisitasCampo,
    boolean possuiPdfJustificativa,
    String justificativaPdfNome
) {}
