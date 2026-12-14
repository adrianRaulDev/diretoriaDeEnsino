package com.sistema.rotinas.domain.enums;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum StatusRotina {
    RASCUNHO("Rascunho"),
    ENVIADO_COORDENACAO("Enviado à Coordenação"),
    ENTREGUE_NO_PRAZO("Entregue no Prazo"),
    AGUARDANDO_LIBERACAO("Aguardando Liberação"),
    LIBERADO_ATRASO("Liberado para Envio em Atraso"),
    ENTREGUE_FORA_DO_PRAZO("Entregue Fora do Prazo");

    private final String label;
}
