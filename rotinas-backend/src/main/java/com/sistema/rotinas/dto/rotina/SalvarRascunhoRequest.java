package com.sistema.rotinas.dto.rotina;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public record SalvarRascunhoRequest(
    @NotEmpty @Valid List<ItemRotaRequest> itens
) {}
