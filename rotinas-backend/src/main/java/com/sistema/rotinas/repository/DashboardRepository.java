package com.sistema.rotinas.repository;

import com.sistema.rotinas.domain.entity.RotinaSemanal;
import com.sistema.rotinas.dto.dashboard.ResumoEntregaSemanalProjection;
import com.sistema.rotinas.dto.dashboard.VisitasEscolaMesProjection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface DashboardRepository extends JpaRepository<RotinaSemanal, UUID> {

    @Query(value = """
        SELECT
            u.id AS usuarioId,
            u.nome AS responsavel,
            u.funcao AS funcao,
            u.divisao AS divisao,
            COALESCE(r.status, 'PENDENTE') AS status,
            r.id AS rotinaId,
            r.data_envio AS dataEnvio,
            r.justificativa_atraso AS justificativaAtraso,
            r.justificativa_pdf_nome AS justificativaPdfNome,
            r.justificativa_pdf_tamanho AS justificativaPdfTamanho,
            COALESCE(r.editada, FALSE) AS editada,
            COALESCE(r.versao_atual, 1) AS versaoAtual,
            r.ultima_edicao_em AS ultimaEdicaoEm,
            COALESCE(r.status_edicao, 'NENHUMA') AS statusEdicao,
            r.motivo_solicitacao_edicao AS motivoSolicitacaoEdicao
        FROM usuarios u
        LEFT JOIN rotinas_semanais r
            ON r.usuario_id = u.id AND r.data_inicio_semana = :inicioSemana
        WHERE u.perfil = 'SUPERVISOR' AND u.ativo = TRUE
        ORDER BY u.nome
        """, nativeQuery = true)
    List<ResumoEntregaSemanalProjection> buscarResumoSemanal(@Param("inicioSemana") LocalDate inicioSemana);

    @Query(value = """
        SELECT
            u.nome AS supervisor,
            e.nome AS escola,
            COUNT(ir.id) AS totalVisitas
        FROM supervisor_escolas se
        JOIN usuarios u ON u.id = se.usuario_id
        JOIN escolas e ON e.id = se.escola_id
        LEFT JOIN rotinas_semanais r
            ON r.usuario_id = u.id
            AND r.status IN ('ENTREGUE_NO_PRAZO', 'ENTREGUE_FORA_DO_PRAZO')
        LEFT JOIN itens_rota ir
            ON ir.rotina_id = r.id
            AND ir.escola_id = e.id
            AND EXTRACT(MONTH FROM ir.data_atividade) = :mes
            AND EXTRACT(YEAR FROM ir.data_atividade) = :ano
        WHERE u.ativo = TRUE
        GROUP BY u.nome, e.nome
        ORDER BY u.nome, totalVisitas DESC
        """, nativeQuery = true)
    List<VisitasEscolaMesProjection> contarVisitasMensais(@Param("mes") int mes, @Param("ano") int ano);
}
