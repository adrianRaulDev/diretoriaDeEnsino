package com.sistema.rotinas.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.sistema.rotinas.domain.entity.ItemRota;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.entity.RotinaVersao;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.*;
import com.sistema.rotinas.dto.rotina.ItemRotaRequest;
import com.sistema.rotinas.dto.rotina.RotinaResponse;
import com.sistema.rotinas.dto.rotina.MeuHistoricoRotinaItemResponse;
import com.sistema.rotinas.dto.rotina.SalvarRascunhoRequest;
import com.sistema.rotinas.exception.BusinessException;
import com.sistema.rotinas.exception.PrazoExpiradoException;
import com.sistema.rotinas.mapper.DomainMapper;
import com.sistema.rotinas.repository.EscolaRepository;
import com.sistema.rotinas.repository.RotinaSemanalRepository;
import com.sistema.rotinas.repository.CoordenacaoRepository;
import com.sistema.rotinas.repository.EnvioCoordenacaoRepository;
import com.sistema.rotinas.repository.RotinaVersaoRepository;
import com.sistema.rotinas.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;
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
    private RotinaVersaoRepository rotinaVersaoRepository;

    @Mock
    private EnvioCoordenacaoRepository envioCoordenacaoRepository;

    @Mock
    private CoordenacaoRepository coordenacaoRepository;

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

    @Spy
    private ObjectMapper objectMapper = new ObjectMapper().registerModule(new JavaTimeModule());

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
    @DisplayName("Deve anexar PDF válido na solicitação de reabertura por atraso")
    void deveAnexarPdfNaSolicitacaoDeReabertura() {
        RotinaSemanal rotina = criarRotinaComTurnos(StatusRotina.RASCUNHO, LocalDateTime.now(ZONE_BR).minusHours(2), 10);
        when(rotinaRepository.findByIdAndUsuarioId(rotina.getId(), supervisor.getId()))
            .thenReturn(Optional.of(rotina));

        byte[] pdfBytes = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile arquivo = new MockMultipartFile("arquivo", "atestado.pdf", "application/pdf", pdfBytes);

        rotinaService.solicitarReaberturaComPdf(
            rotina.getId(),
            supervisor,
            "Atestado médico referente à segunda-feira.",
            arquivo
        );

        assertThat(rotina.getStatus()).isEqualTo(StatusRotina.AGUARDANDO_LIBERACAO);
        assertThat(rotina.getJustificativaPdfNome()).isEqualTo("atestado.pdf");
        assertThat(rotina.getJustificativaPdfTamanho()).isEqualTo((long) pdfBytes.length);
        assertThat(rotina.getJustificativaPdfDados()).isEqualTo(pdfBytes);
        verify(notificacaoService).notificarDiretores(eq(rotina), eq(TipoNotificacao.SOLICITACAO_REABERTURA), contains("atestado.pdf"));
    }

    @Test
    @DisplayName("Deve rejeitar anexo que não seja PDF válido")
    void deveRejeitarArquivoInvalidoNaReabertura() {
        RotinaSemanal rotina = criarRotinaComTurnos(StatusRotina.RASCUNHO, LocalDateTime.now(ZONE_BR).minusHours(2), 10);
        when(rotinaRepository.findByIdAndUsuarioId(rotina.getId(), supervisor.getId()))
            .thenReturn(Optional.of(rotina));

        MockMultipartFile falso = new MockMultipartFile("arquivo", "fake.pdf", "application/pdf", "NAO_E_PDF".getBytes());

        assertThatThrownBy(() -> rotinaService.solicitarReaberturaComPdf(
            rotina.getId(), supervisor, "Justificativa com mais de dez caracteres.", falso
        ))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("PDF válido");
    }

    @Test
    @DisplayName("Deve concluir edição preservando ENTREGUE_NO_PRAZO, arquivando v1 e marcando tag Editada")
    void deveConcluirEdicaoPreservandoStatusNoPrazoEVersionando() {
        RotinaSemanal rotina = criarRotinaComTurnos(StatusRotina.ENTREGUE_NO_PRAZO, LocalDateTime.now(ZONE_BR).plusHours(2), 10);
        rotina.setStatusEdicao(StatusEdicao.LIBERADA);
        rotina.setMotivoSolicitacaoEdicao("Mudança de escola por reunião emergencial.");
        rotina.setEdicaoAnalisadaPor(diretor);
        rotina.setVersaoAtual(1);
        rotina.setEditada(false);

        when(rotinaRepository.findByIdAndUsuarioId(rotina.getId(), supervisor.getId()))
            .thenReturn(Optional.of(rotina));
        when(rotinaRepository.save(any(RotinaSemanal.class))).thenAnswer(inv -> inv.getArgument(0));

        List<ItemRotaRequest> novos = rotina.getItens().stream().map(it -> new ItemRotaRequest(
            it.getDiaSemana(),
            it.getDataAtividade(),
            it.getTurno(),
            it.getAcao(),
            null,
            it.getDiaSemana() == DiaSemana.SEGUNDA && it.getTurno() == Turno.MATUTINO
                ? "U.E. Mariana Luz"
                : it.getLocalDescricao(),
            it.getDeslocamento(),
            it.getDescricao()
        )).toList();

        RotinaResponse res = rotinaService.concluirEdicao(rotina.getId(), supervisor, new SalvarRascunhoRequest(novos));

        assertThat(res.status()).isEqualTo(StatusRotina.ENTREGUE_NO_PRAZO);
        assertThat(res.editada()).isTrue();
        assertThat(res.versaoAtual()).isEqualTo(2);
        assertThat(res.statusEdicao()).isEqualTo(StatusEdicao.NENHUMA);

        ArgumentCaptor<RotinaVersao> captor = ArgumentCaptor.forClass(RotinaVersao.class);
        verify(rotinaVersaoRepository).save(captor.capture());
        RotinaVersao arquivada = captor.getValue();
        assertThat(arquivada.getNumeroVersao()).isEqualTo(1);
        assertThat(arquivada.getStatusNoMomento()).isEqualTo(StatusRotina.ENTREGUE_NO_PRAZO);
        assertThat(arquivada.getAlteracoesJson()).contains("U.E. Gomes de Souza", "U.E. Mariana Luz");
    }

    @Test
    @DisplayName("Deve manter ENTREGUE_FORA_DO_PRAZO ao editar rotina entregue em atraso")
    void devePreservarStatusForaDoPrazoNaEdicao() {
        RotinaSemanal rotina = criarRotinaComTurnos(StatusRotina.ENTREGUE_FORA_DO_PRAZO, LocalDateTime.now(ZONE_BR).minusDays(1), 10);
        rotina.setStatusEdicao(StatusEdicao.LIBERADA);
        rotina.setMotivoSolicitacaoEdicao("Ajuste na descrição do turno vespertino.");
        rotina.setEdicaoAnalisadaPor(diretor);
        rotina.setVersaoAtual(1);

        when(rotinaRepository.findByIdAndUsuarioId(rotina.getId(), supervisor.getId()))
            .thenReturn(Optional.of(rotina));
        when(rotinaRepository.save(any(RotinaSemanal.class))).thenAnswer(inv -> inv.getArgument(0));

        List<ItemRotaRequest> novos = rotina.getItens().stream().map(it -> new ItemRotaRequest(
            it.getDiaSemana(),
            it.getDataAtividade(),
            it.getTurno(),
            it.getAcao(),
            null,
            it.getLocalDescricao(),
            it.getDeslocamento(),
            it.getDiaSemana() == DiaSemana.SEXTA && it.getTurno() == Turno.VESPERTINO
                ? "Nova descrição atualizada para o turno vespertino."
                : it.getDescricao()
        )).toList();

        RotinaResponse res = rotinaService.concluirEdicao(rotina.getId(), supervisor, new SalvarRascunhoRequest(novos));

        assertThat(res.status()).isEqualTo(StatusRotina.ENTREGUE_FORA_DO_PRAZO);
        assertThat(res.editada()).isTrue();
        assertThat(res.versaoAtual()).isEqualTo(2);
    }

    @Test
    @DisplayName("Deve lançar PrazoExpiradoException ao enviar após o prazo sem liberação")
    void deveLancarPrazoExpiradoAposPrazoLimite() {
        RotinaSemanal rotina = criarRotinaComTurnos(
            StatusRotina.RASCUNHO,
            LocalDateTime.now(ZONE_BR).minusMinutes(10),
            10
        );

        when(rotinaRepository.findByIdAndUsuarioId(rotina.getId(), supervisor.getId()))
            .thenReturn(Optional.of(rotina));

        assertThatThrownBy(() -> rotinaService.enviarRotina(rotina.getId(), supervisor))
            .isInstanceOf(PrazoExpiradoException.class);
    }

    @Test
    @DisplayName("Deve listar histórico de rotinas enviadas do supervisor com filtro opcional por ano")
    void deveListarHistoricoDoSupervisorComFiltroDeAno() {
        RotinaSemanal r2026 = criarRotinaComTurnos(StatusRotina.ENTREGUE_NO_PRAZO, LocalDateTime.now(ZONE_BR).plusHours(2), 10);
        r2026.setDataInicioSemana(LocalDate.of(2026, 12, 7));
        r2026.setEditada(true);
        r2026.setVersaoAtual(2);

        RotinaSemanal r2025 = criarRotinaComTurnos(StatusRotina.ENTREGUE_FORA_DO_PRAZO, LocalDateTime.now(ZONE_BR).minusYears(1), 10);
        r2025.setDataInicioSemana(LocalDate.of(2025, 11, 3));

        when(rotinaRepository.findByUsuarioIdAndStatusInOrderByDataInicioSemanaDesc(
            eq(supervisor.getId()),
            eq(List.of(StatusRotina.ENTREGUE_NO_PRAZO, StatusRotina.ENTREGUE_FORA_DO_PRAZO, StatusRotina.ENVIADO_COORDENACAO))
        )).thenReturn(List.of(r2026, r2025));

        List<MeuHistoricoRotinaItemResponse> somente2026 = rotinaService.listarMeuHistorico(supervisor, 2026, null);

        assertThat(somente2026).hasSize(1);
        assertThat(somente2026.get(0).dataInicioSemana()).isEqualTo(LocalDate.of(2026, 12, 7));
        assertThat(somente2026.get(0).editada()).isTrue();
        assertThat(somente2026.get(0).versaoAtual()).isEqualTo(2);
        assertThat(somente2026.get(0).totalTurnos()).isEqualTo(10);
        assertThat(somente2026.get(0).totalVisitasCampo()).isEqualTo(10);
    }

    private RotinaSemanal criarRotinaComTurnos(StatusRotina status, LocalDateTime prazoLimite, int quantidadeTurnos) {
        RotinaSemanal rotina = RotinaSemanal.builder()
            .id(UUID.randomUUID())
            .usuario(supervisor)
            .dataInicioSemana(segundaSemana)
            .prazoLimite(prazoLimite)
            .status(status)
            .editada(false)
            .versaoAtual(1)
            .statusEdicao(StatusEdicao.NENHUMA)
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
