package com.sistema.rotinas.repository;

import com.sistema.rotinas.domain.entity.SolicitacaoAcesso;
import com.sistema.rotinas.domain.enums.StatusSolicitacao;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SolicitacaoAcessoRepository extends JpaRepository<SolicitacaoAcesso, UUID> {
    boolean existsByEmailAndStatus(String email, StatusSolicitacao status);

    @EntityGraph(attributePaths = "coordenacaoSolicitada")
    List<SolicitacaoAcesso> findAllByOrderByCriadoEmDesc();

    long countByStatus(StatusSolicitacao status);
}
