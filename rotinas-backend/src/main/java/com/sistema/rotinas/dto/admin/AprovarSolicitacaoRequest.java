package com.sistema.rotinas.dto.admin;

import java.util.Set;
import java.util.UUID;

public record AprovarSolicitacaoRequest(
    Set<UUID> escolasIds
) {}
