package com.sistema.rotinas.repository;

import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.Perfil;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UsuarioRepository extends JpaRepository<Usuario, UUID> {

    @EntityGraph(attributePaths = "coordenacao")
    Optional<Usuario> findByEmail(String email);

    boolean existsByEmail(String email);

    List<Usuario> findByPerfilAndAtivoTrue(Perfil perfil);

    List<Usuario> findByPerfilInAndAtivoTrue(List<Perfil> perfis);

    List<Usuario> findByCoordenacaoIdAndAtivoTrueOrderByNomeAsc(UUID coordenacaoId);

    long countByCoordenacaoIdAndAtivoTrue(UUID coordenacaoId);

    long countByPerfil(Perfil perfil);

    @EntityGraph(attributePaths = {"escolasVinculadas", "coordenacao"})
    @Query("SELECT u FROM Usuario u ORDER BY u.nome ASC")
    List<Usuario> findAllWithEscolas();

    @EntityGraph(attributePaths = {"escolasVinculadas", "coordenacao"})
    @Query("SELECT u FROM Usuario u WHERE u.id = :id")
    Optional<Usuario> findByIdWithEscolas(@Param("id") UUID id);
}
