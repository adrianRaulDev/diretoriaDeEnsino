package com.sistema.rotinas.repository;

import com.sistema.rotinas.domain.entity.EnvioCoordenacao;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EnvioCoordenacaoRepository extends JpaRepository<EnvioCoordenacao, UUID> {

    @EntityGraph(attributePaths = {"coordenacao", "enviadoPor"})
    Optional<EnvioCoordenacao> findByCoordenacaoIdAndDataInicioSemana(UUID coordenacaoId, LocalDate dataInicioSemana);

    @EntityGraph(attributePaths = {"coordenacao", "enviadoPor"})
    List<EnvioCoordenacao> findByDataInicioSemana(LocalDate dataInicioSemana);

    boolean existsByCoordenacaoIdAndDataInicioSemana(UUID coordenacaoId, LocalDate dataInicioSemana);
}
