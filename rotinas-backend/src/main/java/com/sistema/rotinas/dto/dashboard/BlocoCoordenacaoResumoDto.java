package com.sistema.rotinas.dto.dashboard;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

public record BlocoCoordenacaoResumoDto(
    UUID coordenacaoId,
    String coordenacaoNome,
    UUID coordenadorId,
    String coordenadorNome,
    Integer prazoInternoDiaOffset,
    LocalTime prazoInternoHora,
    LocalDateTime prazoInternoLimite,
    boolean blocoEnviado,
    LocalDateTime dataEnvioBloco,
    String enviadoPorNome,
    String observacaoBloco,
    long totalMembros,
    long entreguesNoPrazo,
    long entreguesForaDoPrazo,
    long enviadasCoordenacao,
    long aguardandoLiberacao,
    long aguardandoEdicao,
    long pendentes
) {}
