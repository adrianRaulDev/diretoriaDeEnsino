package com.sistema.rotinas.repository;

import com.sistema.rotinas.domain.entity.RotinaVersao;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface RotinaVersaoRepository extends JpaRepository<RotinaVersao, UUID> {
    List<RotinaVersao> findByRotinaIdOrderByNumeroVersaoDesc(UUID rotinaId);
    List<RotinaVersao> findByRotinaIdInOrderByRotinaIdAscNumeroVersaoDesc(Collection<UUID> rotinaIds);
}
