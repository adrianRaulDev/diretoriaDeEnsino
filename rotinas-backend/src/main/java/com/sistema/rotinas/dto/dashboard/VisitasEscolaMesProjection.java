package com.sistema.rotinas.dto.dashboard;

import java.util.UUID;

public interface VisitasEscolaMesProjection {
    String getSupervisor();
    UUID getCoordenacaoId();
    String getCoordenacaoNome();
    String getEscola();
    Long getTotalVisitas();
}
