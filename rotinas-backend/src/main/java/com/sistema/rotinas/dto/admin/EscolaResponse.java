package com.sistema.rotinas.dto.admin;

import java.util.UUID;

public record EscolaResponse(
    UUID id,
    String nome,
    String endereco,
    Boolean ativa
) {}
