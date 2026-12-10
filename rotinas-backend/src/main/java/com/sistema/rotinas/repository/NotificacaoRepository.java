package com.sistema.rotinas.repository;

import com.sistema.rotinas.domain.entity.Notificacao;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface NotificacaoRepository extends JpaRepository<Notificacao, UUID> {
    List<Notificacao> findTop30ByDestinatarioIdOrderByCriadoEmDesc(UUID destinatarioId);
    long countByDestinatarioIdAndLidaFalse(UUID destinatarioId);
    Optional<Notificacao> findByIdAndDestinatarioId(UUID id, UUID destinatarioId);
}
