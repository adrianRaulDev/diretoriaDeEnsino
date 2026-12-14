package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.Coordenacao;
import com.sistema.rotinas.domain.entity.EnvioCoordenacao;
import com.sistema.rotinas.domain.entity.ItemRota;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.*;
import com.sistema.rotinas.dto.coordenacao.EnviarBlocoRequest;
import com.sistema.rotinas.dto.coordenacao.EnvioBlocoResponse;
import com.sistema.rotinas.repository.CoordenacaoRepository;
import com.sistema.rotinas.repository.EnvioCoordenacaoRepository;
import com.sistema.rotinas.repository.RotinaSemanalRepository;
import com.sistema.rotinas.repository.UsuarioRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CoordenacaoServiceTest {

    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");

    @Mock private CoordenacaoRepository coordenacaoRepository;
    @Mock private EnvioCoordenacaoRepository envioCoordenacaoRepository;
    @Mock private UsuarioRepository usuarioRepository;
    @Mock private RotinaSemanalRepository rotinaRepository;
    @Mock private ConfiguracaoPrazoService configuracaoPrazoService;
    @Mock private NotificacaoService notificacaoService;
    @Mock private EntityManager entityManager;

    @InjectMocks private CoordenacaoService coordenacaoService;

    @Test
    @DisplayName("Deve enviar bloco da coordenação mesmo com supervisor pendente, entregando coordenador e supervisores prontos")
    void deveEnviarBlocoMesmoComSupervisorPendente() {
        LocalDate semana = LocalDate.of(2026, 12, 14);
        Coordenacao coord = Coordenacao.builder()
            .id(UUID.randomUUID())
            .nome("Anos Iniciais")
            .prazoInternoDiaOffset(-1)
            .prazoInternoHora(LocalTime.of(18, 0))
            .ativa(true)
            .build();

        Usuario coordenador = Usuario.builder()
            .id(UUID.randomUUID()).nome("Carlos Coordenador").perfil(Perfil.SUPERVISOR)
            .funcao(Funcao.COORDENADOR).coordenacao(coord).ativo(true).build();
        Usuario supPronto = Usuario.builder()
            .id(UUID.randomUUID()).nome("Ana Supervisora").perfil(Perfil.SUPERVISOR)
            .funcao(Funcao.SUPERVISOR).coordenacao(coord).ativo(true).build();
        Usuario supPendente = Usuario.builder()
            .id(UUID.randomUUID()).nome("Pedro Pendente").perfil(Perfil.SUPERVISOR)
            .funcao(Funcao.SUPERVISOR).coordenacao(coord).ativo(true).build();

        RotinaSemanal rCoord = criarRotina(coordenador, semana, StatusRotina.RASCUNHO, 10);
        RotinaSemanal rPronto = criarRotina(supPronto, semana, StatusRotina.ENVIADO_COORDENACAO, 10);
        RotinaSemanal rPendente = criarRotina(supPendente, semana, StatusRotina.RASCUNHO, 2);

        when(coordenacaoRepository.findDetailedById(coord.getId())).thenReturn(Optional.of(coord));
        when(configuracaoPrazoService.calcularPrazoLimite(semana)).thenReturn(LocalDateTime.now(ZONE_BR).plusDays(2));
        when(envioCoordenacaoRepository.existsByCoordenacaoIdAndDataInicioSemana(coord.getId(), semana)).thenReturn(false);
        when(usuarioRepository.findByCoordenacaoIdAndAtivoTrueOrderByNomeAsc(coord.getId()))
            .thenReturn(List.of(coordenador, supPronto, supPendente));
        when(rotinaRepository.findByUsuarioCoordenacaoIdAndDataInicioSemana(coord.getId(), semana))
            .thenReturn(List.of(rCoord, rPronto, rPendente));
        when(envioCoordenacaoRepository.save(any(EnvioCoordenacao.class))).thenAnswer(inv -> {
            EnvioCoordenacao e = inv.getArgument(0);
            e.setId(UUID.randomUUID());
            return e;
        });

        EnvioBlocoResponse res = coordenacaoService.enviarBlocoParaDiretor(
            null, coordenador, new EnviarBlocoRequest(semana, "Bloco semanal")
        );

        assertThat(res.totalEnviadasNoBloco()).isEqualTo(2);
        assertThat(res.totalPendentesNoBloco()).isEqualTo(1);
        assertThat(rCoord.getStatus()).isEqualTo(StatusRotina.ENTREGUE_NO_PRAZO);
        assertThat(rPronto.getStatus()).isEqualTo(StatusRotina.ENTREGUE_NO_PRAZO);
        assertThat(rPendente.getStatus()).isEqualTo(StatusRotina.RASCUNHO);
        verify(notificacaoService).notificarDiretores(any(), eq(TipoNotificacao.BLOCO_COORDENACAO_ENVIADO), contains("Anos Iniciais"));
    }

    private RotinaSemanal criarRotina(Usuario u, LocalDate semana, StatusRotina status, int turnos) {
        RotinaSemanal r = RotinaSemanal.builder()
            .id(UUID.randomUUID())
            .usuario(u)
            .dataInicioSemana(semana)
            .prazoLimite(LocalDateTime.now(ZONE_BR).plusDays(2))
            .status(status)
            .itens(new ArrayList<>())
            .build();
        int count = 0;
        for (DiaSemana d : DiaSemana.values()) {
            for (Turno t : Turno.values()) {
                if (count >= turnos) break;
                r.adicionarItens(List.of(ItemRota.builder()
                    .diaSemana(d)
                    .dataAtividade(semana.plusDays(d.ordinal()))
                    .turno(t)
                    .acao(TipoAcao.ACOMPANHAMENTO)
                    .localDescricao("Escola Teste")
                    .deslocamento(Deslocamento.APLICA)
                    .descricao("Acompanhamento pedagógico completo.")
                    .build()));
                count++;
            }
        }
        return r;
    }

    @Test
    @DisplayName("Deve permitir ao ADMIN excluir coordenação limpando vínculos e destravando rotinas em ENVIADO_COORDENACAO")
    void deveExcluirCoordenacaoSemDeixarOrfaos() {
        UUID cid = UUID.randomUUID();
        Usuario admin = Usuario.builder().id(UUID.randomUUID()).perfil(Perfil.ADMIN).ativo(true).build();
        Coordenacao coord = Coordenacao.builder().id(cid).nome("Coord Teste").ativa(true).build();
        Query mockQuery = mock(Query.class);

        when(coordenacaoRepository.findById(cid)).thenReturn(Optional.of(coord));
        when(entityManager.createNativeQuery(anyString())).thenReturn(mockQuery);
        when(mockQuery.setParameter(eq("cid"), eq(cid))).thenReturn(mockQuery);
        when(mockQuery.executeUpdate()).thenReturn(1);

        coordenacaoService.excluir(cid, admin);

        verify(entityManager).flush();
        verify(entityManager, times(7)).createNativeQuery(anyString());
        verify(entityManager).clear();
    }

    @Test
    @DisplayName("Deve impedir exclusão de coordenação por usuário não-ADMIN")
    void deveBloquearExclusaoDeCoordenacaoPorNaoAdmin() {
        Usuario diretor = Usuario.builder().id(UUID.randomUUID()).perfil(Perfil.DIRETOR_ENSINO).ativo(true).build();

        assertThatThrownBy(() -> coordenacaoService.excluir(UUID.randomUUID(), diretor))
            .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(entityManager);
    }
}
