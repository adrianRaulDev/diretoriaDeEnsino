package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.ConfiguracaoPrazo;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.Perfil;
import com.sistema.rotinas.domain.enums.StatusRotina;
import com.sistema.rotinas.dto.configuracao.ConfiguracaoPrazoRequest;
import com.sistema.rotinas.dto.configuracao.ConfiguracaoPrazoResponse;
import com.sistema.rotinas.repository.ConfiguracaoPrazoRepository;
import com.sistema.rotinas.repository.RotinaSemanalRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ConfiguracaoPrazoServiceTest {

    @Mock
    private ConfiguracaoPrazoRepository configRepository;

    @Mock
    private RotinaSemanalRepository rotinaRepository;

    @InjectMocks
    private ConfiguracaoPrazoService service;

    private Usuario diretor;

    @BeforeEach
    void setUp() {
        diretor = Usuario.builder()
            .id(UUID.randomUUID())
            .nome("Diretora Helena")
            .email("helena@rotinas.edu.br")
            .perfil(Perfil.DIRETOR_ENSINO)
            .ativo(true)
            .build();
    }

    @Test
    @DisplayName("Deve calcular prazo limite usando diaOffset negativo (sexta-feira anterior)")
    void deveCalcularPrazoComOffsetNegativo() {
        when(configRepository.findById(1)).thenReturn(Optional.of(
            ConfiguracaoPrazo.builder()
                .id(1)
                .diaOffset(-3)
                .horaLimite(LocalTime.of(17, 30))
                .build()
        ));

        LocalDate segunda = LocalDate.of(2026, 12, 14);
        LocalDateTime prazo = service.calcularPrazoLimite(segunda);

        assertThat(prazo).isEqualTo(LocalDateTime.of(2026, 12, 11, 17, 30));
    }

    @Test
    @DisplayName("Deve atualizar configuração e recalcular prazo dos rascunhos abertos quando solicitado")
    void deveAtualizarConfiguracaoERecalcularRascunhos() {
        ConfiguracaoPrazo existente = ConfiguracaoPrazo.builder()
            .id(1)
            .diaOffset(0)
            .horaLimite(LocalTime.of(12, 0))
            .build();

        RotinaSemanal rascunho = RotinaSemanal.builder()
            .id(UUID.randomUUID())
            .dataInicioSemana(LocalDate.of(2026, 12, 14))
            .prazoLimite(LocalDateTime.of(2026, 12, 14, 12, 0))
            .status(StatusRotina.RASCUNHO)
            .build();

        when(configRepository.findById(1)).thenReturn(Optional.of(existente));
        when(configRepository.save(any(ConfiguracaoPrazo.class))).thenAnswer(inv -> inv.getArgument(0));
        when(rotinaRepository.findByStatusAndDataInicioSemanaGreaterThanEqual(eq(StatusRotina.RASCUNHO), any(LocalDate.class)))
            .thenReturn(List.of(rascunho));

        ConfiguracaoPrazoRequest request = new ConfiguracaoPrazoRequest(1, LocalTime.of(18, 0), true);
        ConfiguracaoPrazoResponse response = service.atualizar(request, diretor);

        assertThat(response.diaOffset()).isEqualTo(1);
        assertThat(response.horaLimite()).isEqualTo(LocalTime.of(18, 0));
        assertThat(response.atualizadoPorNome()).isEqualTo("Diretora Helena");
        assertThat(rascunho.getPrazoLimite()).isEqualTo(LocalDateTime.of(2026, 12, 15, 18, 0));

        verify(rotinaRepository).saveAll(List.of(rascunho));
    }

    @Test
    @DisplayName("Não deve alterar rascunhos abertos quando aplicarAosRascunhosAbertos for false")
    void naoDeveAlterarRascunhosQuandoDesmarcado() {
        when(configRepository.findById(1)).thenReturn(Optional.empty());
        when(configRepository.save(any(ConfiguracaoPrazo.class))).thenAnswer(inv -> inv.getArgument(0));

        ConfiguracaoPrazoRequest request = new ConfiguracaoPrazoRequest(-1, LocalTime.of(23, 59), false);
        ConfiguracaoPrazoResponse response = service.atualizar(request, diretor);

        assertThat(response.diaOffset()).isEqualTo(-1);
        assertThat(response.horaLimite()).isEqualTo(LocalTime.of(23, 59));
        verifyNoInteractions(rotinaRepository);
    }
}
