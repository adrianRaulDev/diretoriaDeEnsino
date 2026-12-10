package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.ItemRota;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.*;
import com.sistema.rotinas.dto.rotina.RotinaResponse;
import com.sistema.rotinas.exception.BusinessException;
import com.sistema.rotinas.exception.PrazoExpiradoException;
import com.sistema.rotinas.mapper.DomainMapper;
import com.sistema.rotinas.repository.EscolaRepository;
import com.sistema.rotinas.repository.RotinaSemanalRepository;
import com.sistema.rotinas.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RotinaServiceTest {

    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");

    @Mock
    private RotinaSemanalRepository rotinaRepository;

    @Mock
    private EscolaRepository escolaRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private NotificacaoService notificacaoService;

    @Mock
    private ConfiguracaoPrazoService configuracaoPrazoService;

    @Spy
    private DomainMapper mapper = new DomainMapper();

    @InjectMocks
    private RotinaService rotinaService;

    private Usuario supervisor;
    private Usuario diretor;
    private LocalDate segundaSemana;

    @BeforeEach
    void setUp() {
        supervisor = Usuario.builder()
            .id(UUID.randomUUID())
            .nome("Maria Silva")
            .email("maria@rotinas.edu.br")
            .perfil(Perfil.SUPERVISOR)
            .funcao(Funcao.SUPERVISOR)
            .ativo(true)
            .build();

        diretor = Usuario.builder()
            .id(UUID.randomUUID())
            .nome("Carlos Souza")
            .email("carlos@rotinas.edu.br")
            .perfil(Perfil.DIRETOR_ENSINO)
            .ativo(true)
            .build();

        segundaSemana = LocalDate.of(2026, 12, 7);
    }

    @Test
    @DisplayName("Deve criar novo rascunho utilizando o prazo configurado pelo Diretor de Ensino")
    void deveCriarRascunhoComPrazoConfiguradoPeloDiretor() {
        LocalDateTime prazoCalculado = LocalDateTime.of(2026, 12, 4, 18, 0);

        when(rotinaRepository.findByUsuarioIdAndDataInicioSemana(supervisor.getId(), segundaSemana))
            .thenReturn(Optional.empty());
        when(configuracaoPrazoService.calcularPrazoLimite(segundaSemana))
            .thenReturn(prazoCalculado);
        when(rotinaRepository.save(any(RotinaSemanal.class))).thenAnswer(inv -> {
            RotinaSemanal r = inv.getArgument(0);
            r.setId(UUID.randomUUID());
            return r;
        });

        // Passa quarta-feira (09/12) e valida normalização para segunda (07/12)
        RotinaResponse response = rotinaService.buscarOuCriarRascunho(supervisor, LocalDate.of(2026, 12, 9));

        assertThat(response.dataInicioSemana()).isEqualTo(segundaSemana);
        assertThat(response.prazoLimite()).isEqualTo(prazoCalculado);
        assertThat(response.status()).isEqualTo(StatusRotina.RASCUNHO);
        verify(configuracaoPrazoService).calcularPrazoLimite(segundaSemana);
    }

    @Test
    @DisplayName("Deve enviar rotina no prazo quando os 10 turnos estiverem preenchidos e antes do prazo limite")
    void deveEnviarRotinaNoPrazo() {
        RotinaSemanal rotina = criarRotinaComTurnos(
            StatusRotina.RASCUNHO,
            LocalDateTime.now(ZONE_BR).plusHours(4),
            10
        );

        when(rotinaRepository.findByIdAndUsuarioId(rotina.getId(), supervisor.getId()))
            .thenReturn(Optional.of(rotina));
        when(rotinaRepository.save(any(RotinaSemanal.class)))
            .thenAnswer(inv -> inv.getArgument(0));

        RotinaResponse response = rotinaService.enviarRotina(rotina.getId(), supervisor);

        assertThat(response.status()).isEqualTo(StatusRotina.ENTREGUE_NO_PRAZO);
        assertThat(response.dataEnvio()).isNotNull();
        assertThat(response.itens()).hasSize(10);

        verify(rotinaRepository).save(rotina);
        verify(notificacaoService).notificarDiretores(
            eq(rotina),
            eq(TipoNotificacao.ROTINA_ENVIADA),
            contains("Entregue no Prazo")
        );
    }

    @Test
    @DisplayName("Deve bloquear envio quando faltarem turnos preenchidos (menos de 10 itens)")
    void deveBloquearEnvioComTurnosIncompletos() {
        RotinaSemanal rotina = criarRotinaComTurnos(
            StatusRotina.RASCUNHO,
            LocalDateTime.now(ZONE_BR).plusHours(4),
            9
        );

        when(rotinaRepository.findByIdAndUsuarioId(rotina.getId(), supervisor.getId()))
            .thenReturn(Optional.of(rotina));

        assertThatThrownBy(() -> rotinaService.enviarRotina(rotina.getId(), supervisor))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("10 turnos");

        verify(rotinaRepository, never()).save(any());
        verifyNoInteractions(notificacaoService);
    }

    @Test
    @DisplayName("Deve lançar PrazoExpiradoException ao tentar enviar após o prazo limite sem liberação")
    void deveLancarPrazoExpiradoAposPrazoLimite() {
        RotinaSemanal rotina = criarRotinaComTurnos(
            StatusRotina.RASCUNHO,
            LocalDateTime.now(ZONE_BR).minusMinutes(10),
            10
        );

        when(rotinaRepository.findByIdAndUsuarioId(rotina.getId(), supervisor.getId()))
            .thenReturn(Optional.of(rotina));

        assertThatThrownBy(() -> rotinaService.enviarRotina(rotina.getId(), supervisor))
            .isInstanceOf(PrazoExpiradoException.class)
            .hasMessageContaining("prazo de entrega expirou");

        assertThat(rotina.getStatus()).isEqualTo(StatusRotina.RASCUNHO);
        verify(rotinaRepository, never()).save(any());
        verifyNoInteractions(notificacaoService);
    }

    @Test
    @DisplayName("Deve registrar solicitação de reabertura, atualizar status e notificar diretores")
    void deveSolicitarReaberturaComJustificativa() {
        RotinaSemanal rotina = criarRotinaComTurnos(
            StatusRotina.RASCUNHO,
            LocalDateTime.now(ZONE_BR).minusHours(2),
            10
        );

        when(rotinaRepository.findByIdAndUsuarioId(rotina.getId(), supervisor.getId()))
            .thenReturn(Optional.of(rotina));

        rotinaService.solicitarReabertura(
            rotina.getId(),
            supervisor,
            "  Instabilidade na internet da escola rural  "
        );

        assertThat(rotina.getStatus()).isEqualTo(StatusRotina.AGUARDANDO_LIBERACAO);
        assertThat(rotina.getJustificativaAtraso()).isEqualTo("Instabilidade na internet da escola rural");

        verify(rotinaRepository).save(rotina);
        verify(notificacaoService).notificarDiretores(
            eq(rotina),
            eq(TipoNotificacao.SOLICITACAO_REABERTURA),
            contains("Instabilidade na internet da escola rural")
        );
    }

    @Test
    @DisplayName("Deve impedir envio enquanto a rotina estiver aguardando liberação do Diretor")
    void deveBloquearEnvioEnquantoAguardaLiberacao() {
        RotinaSemanal rotina = criarRotinaComTurnos(
            StatusRotina.AGUARDANDO_LIBERACAO,
            LocalDateTime.now(ZONE_BR).minusHours(2),
            10
        );

        when(rotinaRepository.findByIdAndUsuarioId(rotina.getId(), supervisor.getId()))
            .thenReturn(Optional.of(rotina));

        assertThatThrownBy(() -> rotinaService.enviarRotina(rotina.getId(), supervisor))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("Aguarde a liberação");

        verify(rotinaRepository, never()).save(any());
        verifyNoInteractions(notificacaoService);
    }

    @Test
    @DisplayName("Deve liberar envio em atraso pelo Diretor e notificar o supervisor")
    void deveLiberarEnvioEmAtraso() {
        RotinaSemanal rotina = criarRotinaComTurnos(
            StatusRotina.AGUARDANDO_LIBERACAO,
            LocalDateTime.now(ZONE_BR).minusHours(3),
            10
        );

        when(rotinaRepository.findDetailedById(rotina.getId()))
            .thenReturn(Optional.of(rotina));

        rotinaService.liberarEnvioEmAtraso(rotina.getId(), diretor);

        assertThat(rotina.getStatus()).isEqualTo(StatusRotina.LIBERADO_ATRASO);
        assertThat(rotina.getLiberadoPor()).isEqualTo(diretor);
        assertThat(rotina.getDataLiberacao()).isNotNull();

        verify(rotinaRepository).save(rotina);
        verify(notificacaoService).notificarUsuario(
            eq(supervisor),
            eq(rotina),
            eq(TipoNotificacao.REABERTURA_LIBERADA),
            contains(diretor.getNome())
        );
    }

    @Test
    @DisplayName("Deve concluir entrega como ENTREGUE_FORA_DO_PRAZO após liberação mesmo com prazo expirado")
    void deveEnviarRotinaForaDoPrazoAposLiberacao() {
        RotinaSemanal rotina = criarRotinaComTurnos(
            StatusRotina.LIBERADO_ATRASO,
            LocalDateTime.now(ZONE_BR).minusDays(1),
            10
        );
        rotina.setLiberadoPor(diretor);
        rotina.setDataLiberacao(LocalDateTime.now(ZONE_BR).minusMinutes(15));

        when(rotinaRepository.findByIdAndUsuarioId(rotina.getId(), supervisor.getId()))
            .thenReturn(Optional.of(rotina));
        when(rotinaRepository.save(any(RotinaSemanal.class)))
            .thenAnswer(inv -> inv.getArgument(0));

        RotinaResponse response = rotinaService.enviarRotina(rotina.getId(), supervisor);

        assertThat(response.status()).isEqualTo(StatusRotina.ENTREGUE_FORA_DO_PRAZO);
        assertThat(response.statusLabel()).isEqualTo("Entregue Fora do Prazo");
        assertThat(response.dataEnvio()).isNotNull();

        verify(rotinaRepository).save(rotina);
        verify(notificacaoService).notificarDiretores(
            eq(rotina),
            eq(TipoNotificacao.ROTINA_ENVIADA),
            contains("Entregue Fora do Prazo")
        );
    }

    @Test
    @DisplayName("Não deve permitir reenviar ou liberar rotina já entregue")
    void naoDeveAlterarRotinaJaEntregue() {
        RotinaSemanal entregue = criarRotinaComTurnos(
            StatusRotina.ENTREGUE_NO_PRAZO,
            LocalDateTime.now(ZONE_BR).plusHours(2),
            10
        );

        when(rotinaRepository.findByIdAndUsuarioId(entregue.getId(), supervisor.getId()))
            .thenReturn(Optional.of(entregue));
        when(rotinaRepository.findDetailedById(entregue.getId()))
            .thenReturn(Optional.of(entregue));

        assertThatThrownBy(() -> rotinaService.enviarRotina(entregue.getId(), supervisor))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("já foi enviada");

        assertThatThrownBy(() -> rotinaService.solicitarReabertura(entregue.getId(), supervisor, "Justificativa válida"))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("já foi entregue");

        assertThatThrownBy(() -> rotinaService.liberarEnvioEmAtraso(entregue.getId(), diretor))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("já foi entregue");
    }

    private RotinaSemanal criarRotinaComTurnos(StatusRotina status, LocalDateTime prazoLimite, int quantidadeTurnos) {
        RotinaSemanal rotina = RotinaSemanal.builder()
            .id(UUID.randomUUID())
            .usuario(supervisor)
            .dataInicioSemana(segundaSemana)
            .prazoLimite(prazoLimite)
            .status(status)
            .itens(new ArrayList<>())
            .build();

        List<ItemRota> itens = new ArrayList<>();
        DiaSemana[] dias = DiaSemana.values();
        Turno[] turnos = Turno.values();

        int criados = 0;
        for (int d = 0; d < dias.length && criados < quantidadeTurnos; d++) {
            for (int t = 0; t < turnos.length && criados < quantidadeTurnos; t++) {
                itens.add(ItemRota.builder()
                    .id(UUID.randomUUID())
                    .diaSemana(dias[d])
                    .dataAtividade(segundaSemana.plusDays(d))
                    .turno(turnos[t])
                    .acao(TipoAcao.ACOMPANHAMENTO)
                    .localDescricao("U.E. Gomes de Souza")
                    .deslocamento(Deslocamento.APLICA)
                    .descricao("Acompanhamento pedagógico das turmas do ensino fundamental.")
                    .build());
                criados++;
            }
        }

        rotina.adicionarItens(itens);
        return rotina;
    }
}
