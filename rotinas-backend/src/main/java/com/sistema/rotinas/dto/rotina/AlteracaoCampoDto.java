package com.sistema.rotinas.dto.rotina;

public record AlteracaoCampoDto(
    String diaSemana,
    String turno,
    String campo,
    String valorAnterior,
    String valorNovo
) {}
