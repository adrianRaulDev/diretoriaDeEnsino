package com.sistema.rotinas.repository;

import com.sistema.rotinas.domain.entity.SolicitacaoRecuperacaoSenha;
import com.sistema.rotinas.domain.enums.StatusSolicitacao;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SolicitacaoRecuperacaoSenhaRepository extends JpaRepository<SolicitacaoRecuperacaoSenha, UUID> {

    boolean existsByUsuarioIdAndStatus(UUID usuarioId, StatusSolicitacao status);

    @EntityGraph(attributePaths = {"usuario", "usuario.coordenacao", "analisadoPor"})
    List<SolicitacaoRecuperacaoSenha> findAllByOrderByCriadoEmDesc();

    @EntityGraph(attributePaths = {"usuario", "usuario.coordenacao", "analisadoPor"})
    Optional<SolicitacaoRecuperacaoSenha> findDetailedById(UUID id);
}
