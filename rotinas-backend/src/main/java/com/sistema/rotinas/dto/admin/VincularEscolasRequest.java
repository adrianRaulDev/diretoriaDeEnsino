package com.sistema.rotinas.dto.admin;

import jakarta.validation.constraints.NotNull;

import java.util.Set;
import java.util.UUID;

public record VincularEscolasRequest(
    @NotNull Set<UUID> escolasIds
) {}
