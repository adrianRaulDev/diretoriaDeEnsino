package com.sistema.rotinas.mapper;

import com.sistema.rotinas.domain.entity.*;
import com.sistema.rotinas.domain.enums.StatusEdicao;
import com.sistema.rotinas.domain.enums.StatusRotina;
import com.sistema.rotinas.dto.admin.EscolaResponse;
import com.sistema.rotinas.dto.admin.UsuarioResponse;
import com.sistema.rotinas.dto.notificacao.NotificacaoResponse;
import com.sistema.rotinas.dto.rotina.ItemRotaResponse;
import com.sistema.rotinas.dto.rotina.RotinaResponse;
import org.springframework.stereotype.Component;

import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.UUID;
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

        UUID coordId = usuario.getCoordenacao() != null ? usuario.getCoordenacao().getId() : null;
        String coordNome = usuario.getCoordenacaoNomeSeguro();

        return new UsuarioResponse(
            usuario.getId(),
            usuario.getNome(),
            usuario.getEmail(),
            usuario.getPerfil(),
            usuario.getFuncao(),
            coordId,
            coordNome,
            coordNome,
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
        return toRotinaResponse(rotina, false);
    }

    public RotinaResponse toRotinaResponse(RotinaSemanal rotina, boolean blocoCoordenacaoEnviado) {
        List<ItemRotaResponse> itensOrdenados = rotina.getItens().stream()
            .sorted(Comparator.comparing(ItemRota::getDataAtividade)
                .thenComparing(ItemRota::getTurno))
            .map(this::toItemRotaResponse)
            .toList();

        Usuario u = rotina.getUsuario();
        UUID coordId = u.getCoordenacao() != null ? u.getCoordenacao().getId() : null;
        String coordNome = u.getCoordenacaoNomeSeguro();

        boolean podeEditarLivremente = rotina.getStatus() == StatusRotina.RASCUNHO
            || rotina.getStatus() == StatusRotina.LIBERADO_ATRASO
            || (rotina.getStatus() == StatusRotina.ENVIADO_COORDENACAO && !blocoCoordenacaoEnviado);

        return new RotinaResponse(
            rotina.getId(),
            u.getId(),
            u.getNome(),
            u.getFuncao(),
            coordId,
            coordNome,
            rotina.getDataInicioSemana(),
            rotina.getPrazoLimite(),
            rotina.getPrazoInternoLimite(),
            Boolean.TRUE.equals(rotina.getAtrasoPrazoInterno()),
            blocoCoordenacaoEnviado,
            podeEditarLivremente,
            rotina.getStatus(),
            rotina.getStatus().getLabel(),
            rotina.getJustificativaAtraso(),
            rotina.getJustificativaPdfNome(),
            rotina.getJustificativaPdfTamanho(),
            rotina.getDataEnvio(),
            rotina.getDataEnvioCoordenacao(),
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
            notificacao.getRecuperacaoSenhaId(),
            notificacao.getTipo(),
            notificacao.getMensagem(),
            notificacao.getLida(),
            notificacao.getCriadoEm()
        );
    }
}
