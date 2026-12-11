package com.sistema.rotinas.repository;

import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.domain.enums.StatusRotina;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RotinaSemanalRepository extends JpaRepository<RotinaSemanal, UUID> {

    @EntityGraph(attributePaths = {"itens", "usuario", "edicaoAnalisadaPor"})
    Optional<RotinaSemanal> findByIdAndUsuarioId(UUID id, UUID usuarioId);

    @EntityGraph(attributePaths = {"itens", "usuario"})
    Optional<RotinaSemanal> findByUsuarioIdAndDataInicioSemana(UUID usuarioId, LocalDate dataInicioSemana);

    @EntityGraph(attributePaths = {"itens", "usuario", "edicaoAnalisadaPor"})
    Optional<RotinaSemanal> findDetailedById(UUID id);

    @EntityGraph(attributePaths = {"itens", "usuario"})
    List<RotinaSemanal> findByDataInicioSemanaAndStatusInOrderByUsuarioNomeAsc(
        LocalDate dataInicioSemana,
        List<StatusRotina> statuses
    );

    @EntityGraph(attributePaths = {"itens", "usuario"})
    List<RotinaSemanal> findByDataInicioSemanaBetweenAndStatusInOrderByDataInicioSemanaDescUsuarioNomeAsc(
        LocalDate inicio,
        LocalDate fim,
        List<StatusRotina> statuses
    );

    @EntityGraph(attributePaths = {"itens", "usuario"})
    List<RotinaSemanal> findByUsuarioIdAndStatusInOrderByDataInicioSemanaDesc(
        UUID usuarioId,
        List<StatusRotina> statuses
    );

    List<RotinaSemanal> findByStatusAndDataInicioSemanaGreaterThanEqual(
        StatusRotina status,
        LocalDate dataInicioSemana
    );
}
