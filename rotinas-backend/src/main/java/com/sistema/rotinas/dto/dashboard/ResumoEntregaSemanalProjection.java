package com.sistema.rotinas.dto.dashboard;

import java.time.LocalDateTime;
import java.util.UUID;

public interface ResumoEntregaSemanalProjection {
    UUID getUsuarioId();
    String getResponsavel();
    String getFuncao();
    UUID getCoordenacaoId();
    String getCoordenacaoNome();
    String getDivisao();
    String getStatus();
    UUID getRotinaId();
    LocalDateTime getDataEnvio();
    LocalDateTime getDataEnvioCoordenacao();
    Boolean getAtrasoPrazoInterno();
    String getJustificativaAtraso();
    String getJustificativaPdfNome();
    Long getJustificativaPdfTamanho();
    Boolean getEditada();
    Integer getVersaoAtual();
    LocalDateTime getUltimaEdicaoEm();
    String getStatusEdicao();
    String getMotivoSolicitacaoEdicao();
}
