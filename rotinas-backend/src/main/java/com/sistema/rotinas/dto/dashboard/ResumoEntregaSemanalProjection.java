package com.sistema.rotinas.dto.dashboard;

import java.time.LocalDateTime;
import java.util.UUID;

public interface ResumoEntregaSemanalProjection {
    UUID getUsuarioId();
    String getResponsavel();
    String getFuncao();
    String getDivisao();
    String getStatus();
    UUID getRotinaId();
    LocalDateTime getDataEnvio();
    String getJustificativaAtraso();
}
