package com.sistema.rotinas.mapper;

import com.sistema.rotinas.domain.entity.*;
import com.sistema.rotinas.domain.enums.StatusEdicao;
import com.sistema.rotinas.dto.admin.EscolaResponse;
import com.sistema.rotinas.dto.admin.UsuarioResponse;
import com.sistema.rotinas.dto.notificacao.NotificacaoResponse;
import com.sistema.rotinas.dto.rotina.ItemRotaResponse;
import com.sistema.rotinas.dto.rotina.RotinaResponse;
import org.springframework.stereotype.Component;

import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Component
public class DomainMapper {

    public EscolaResponse toEscolaResponse(Escola escola) {
        return new EscolaResponse(
            escola.getId(),
            escola.getNome(),
            escola.getEndereco(),
            escola.getAtiva()
        );
    }

    public UsuarioResponse toUsuarioResponse(Usuario usuario) {
        Set<EscolaResponse> escolas = usuario.getEscolasVinculadas().stream()
            .map(this::toEscolaResponse)
            .collect(Collectors.toSet());

        return new UsuarioResponse(
            usuario.getId(),
            usuario.getNome(),
            usuario.getEmail(),
            usuario.getPerfil(),
            usuario.getFuncao(),
            usuario.getDivisao(),
            usuario.getAtivo(),
            escolas
        );
    }

    public ItemRotaResponse toItemRotaResponse(ItemRota item) {
        return new ItemRotaResponse(
            item.getId(),
            item.getDiaSemana(),
            item.getDataAtividade(),
            item.getTurno(),
            item.getAcao(),
            item.getEscola() != null ? item.getEscola().getId() : null,
            item.getLocalDescricao(),
            item.getDeslocamento(),
            item.getDescricao()
        );
    }

    public RotinaResponse toRotinaResponse(RotinaSemanal rotina) {
        List<ItemRotaResponse> itensOrdenados = rotina.getItens().stream()
            .sorted(Comparator.comparing(ItemRota::getDataAtividade)
                .thenComparing(ItemRota::getTurno))
            .map(this::toItemRotaResponse)
            .toList();

        return new RotinaResponse(
            rotina.getId(),
            rotina.getUsuario().getId(),
            rotina.getUsuario().getNome(),
            rotina.getUsuario().getFuncao(),
            rotina.getDataInicioSemana(),
            rotina.getPrazoLimite(),
            rotina.getStatus(),
            rotina.getStatus().getLabel(),
            rotina.getJustificativaAtraso(),
            rotina.getJustificativaPdfNome(),
            rotina.getJustificativaPdfTamanho(),
            rotina.getDataEnvio(),
            rotina.getDataLiberacao(),
            Boolean.TRUE.equals(rotina.getEditada()),
            rotina.getVersaoAtual() != null ? rotina.getVersaoAtual() : 1,
            rotina.getUltimaEdicaoEm(),
            rotina.getStatusEdicao() != null ? rotina.getStatusEdicao() : StatusEdicao.NENHUMA,
            rotina.getMotivoSolicitacaoEdicao(),
            rotina.getMotivoRecusaEdicao(),
            itensOrdenados
        );
    }

    public NotificacaoResponse toNotificacaoResponse(Notificacao notificacao) {
        return new NotificacaoResponse(
            notificacao.getId(),
            notificacao.getRotina() != null ? notificacao.getRotina().getId() : null,
            notificacao.getTipo(),
            notificacao.getMensagem(),
            notificacao.getLida(),
            notificacao.getCriadoEm()
        );
    }
}
