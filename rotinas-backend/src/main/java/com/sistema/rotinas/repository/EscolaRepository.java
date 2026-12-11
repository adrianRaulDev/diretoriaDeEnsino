package com.sistema.rotinas.repository;

import com.sistema.rotinas.domain.entity.Escola;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface EscolaRepository extends JpaRepository<Escola, UUID> {
    List<Escola> findByAtivaTrueOrderByNomeAsc();
    List<Escola> findAllByOrderByNomeAsc();
}
