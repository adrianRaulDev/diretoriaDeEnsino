package com.sistema.rotinas.repository;

import com.sistema.rotinas.domain.entity.Coordenacao;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CoordenacaoRepository extends JpaRepository<Coordenacao, UUID> {

    @EntityGraph(attributePaths = "coordenador")
    @Query("SELECT c FROM Coordenacao c ORDER BY c.nome ASC")
    List<Coordenacao> findAllWithCoordenador();

    @EntityGraph(attributePaths = "coordenador")
    @Query("SELECT c FROM Coordenacao c WHERE c.ativa = TRUE ORDER BY c.nome ASC")
    List<Coordenacao> findAtivasWithCoordenador();

    @EntityGraph(attributePaths = "coordenador")
    @Query("SELECT c FROM Coordenacao c WHERE c.id = :id")
    Optional<Coordenacao> findDetailedById(@Param("id") UUID id);

    @EntityGraph(attributePaths = "coordenador")
    Optional<Coordenacao> findByCoordenadorId(UUID coordenadorId);

    Optional<Coordenacao> findByNomeIgnoreCase(String nome);

    boolean existsByNomeIgnoreCase(String nome);
}
