package com.sistema.rotinas.repository;

import com.sistema.rotinas.domain.entity.ConfiguracaoPrazo;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ConfiguracaoPrazoRepository extends JpaRepository<ConfiguracaoPrazo, Integer> {

    @Override
    @EntityGraph(attributePaths = "atualizadoPor")
    Optional<ConfiguracaoPrazo> findById(Integer id);
}
