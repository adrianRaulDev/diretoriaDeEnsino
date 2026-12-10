package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.ConfiguracaoPrazo;
import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.StatusRotina;
import com.sistema.rotinas.dto.configuracao.ConfiguracaoPrazoRequest;
import com.sistema.rotinas.dto.configuracao.ConfiguracaoPrazoResponse;
import com.sistema.rotinas.repository.ConfiguracaoPrazoRepository;
import com.sistema.rotinas.repository.RotinaSemanalRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ConfiguracaoPrazoService {

    private static final int CONFIG_ID = 1;
    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");

    private final ConfiguracaoPrazoRepository configRepository;
    private final RotinaSemanalRepository rotinaRepository;

    @Transactional(readOnly = true)
    public ConfiguracaoPrazoResponse obterAtual() {
        ConfiguracaoPrazo config = buscarOuPadrao();
        return toResponse(config);
    }

    @Transactional(readOnly = true)
    public LocalDateTime calcularPrazoLimite(LocalDate segundaFeira) {
        ConfiguracaoPrazo config = buscarOuPadrao();
        return segundaFeira.plusDays(config.getDiaOffset()).atTime(config.getHoraLimite());
    }

    @Transactional
    public ConfiguracaoPrazoResponse atualizar(ConfiguracaoPrazoRequest req, Usuario diretor) {
        ConfiguracaoPrazo config = buscarOuPadrao();
        config.setDiaOffset(req.diaOffset());
        config.setHoraLimite(req.horaLimite());
        config.setAtualizadoPor(diretor);
        config.setAtualizadoEm(LocalDateTime.now(ZONE_BR));

        ConfiguracaoPrazo salva = configRepository.save(config);

        if (req.aplicarAosRascunhosAbertos()) {
            LocalDate segundaAtual = LocalDate.now(ZONE_BR)
                .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));

            List<RotinaSemanal> rascunhos = rotinaRepository
                .findByStatusAndDataInicioSemanaGreaterThanEqual(StatusRotina.RASCUNHO, segundaAtual);

            for (RotinaSemanal r : rascunhos) {
                r.setPrazoLimite(
                    r.getDataInicioSemana().plusDays(salva.getDiaOffset()).atTime(salva.getHoraLimite())
                );
            }
            rotinaRepository.saveAll(rascunhos);
        }

        return toResponse(salva);
    }

    private ConfiguracaoPrazo buscarOuPadrao() {
        return configRepository.findById(CONFIG_ID)
            .orElseGet(() -> ConfiguracaoPrazo.builder()
                .id(CONFIG_ID)
                .diaOffset(0)
                .horaLimite(LocalTime.of(12, 0))
                .build());
    }

    private ConfiguracaoPrazoResponse toResponse(ConfiguracaoPrazo config) {
        return new ConfiguracaoPrazoResponse(
            config.getDiaOffset(),
            config.getHoraLimite(),
            config.getAtualizadoPor() != null ? config.getAtualizadoPor().getNome() : null,
            config.getAtualizadoEm()
        );
    }
}
