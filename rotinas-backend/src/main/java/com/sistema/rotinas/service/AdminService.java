package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.Coordenacao;
import com.sistema.rotinas.domain.entity.Escola;
import com.sistema.rotinas.domain.entity.SolicitacaoRecuperacaoSenha;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;
import com.sistema.rotinas.domain.enums.StatusSolicitacao;
import com.sistema.rotinas.dto.admin.*;
import com.sistema.rotinas.dto.auth.EsqueciSenhaRequest;
import com.sistema.rotinas.exception.BusinessException;
import com.sistema.rotinas.mapper.DomainMapper;
import com.sistema.rotinas.repository.CoordenacaoRepository;
import com.sistema.rotinas.repository.EscolaRepository;
import com.sistema.rotinas.repository.SolicitacaoRecuperacaoSenhaRepository;
import com.sistema.rotinas.repository.UsuarioRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminService {

    public static final String SENHA_PADRAO = "12345678";
    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");

    private final UsuarioRepository usuarioRepository;
    private final EscolaRepository escolaRepository;
    private final CoordenacaoRepository coordenacaoRepository;
    private final SolicitacaoRecuperacaoSenhaRepository recuperacaoRepository;
    private final NotificacaoService notificacaoService;
    private final PasswordEncoder passwordEncoder;
    private final DomainMapper mapper;
    private final EntityManager entityManager;

    @Transactional(readOnly = true)
    public List<UsuarioResponse> listarUsuarios() {
        return usuarioRepository.findAllWithEscolas().stream()
            .map(mapper::toUsuarioResponse)
            .toList();
    }

    @Transactional
    public UsuarioResponse criarUsuario(UsuarioCreateRequest req) {
        String emailNormalizado = req.email().trim().toLowerCase();
        if (usuarioRepository.existsByEmail(emailNormalizado)) {
            throw new BusinessException("Já existe um usuário cadastrado com este e-mail.");
        }

        if (req.perfil() == Perfil.SUPERVISOR && req.funcao() == null) {
            throw new BusinessException("Informe a função (COORDENADOR ou SUPERVISOR) para este perfil.");
        }

        String senhaEfetiva;
        if (req.senha() == null || req.senha().isBlank()) {
            senhaEfetiva = SENHA_PADRAO;
        } else {
            senhaEfetiva = req.senha().trim();
            if (senhaEfetiva.length() < 6) {
                throw new BusinessException("A senha deve ter pelo menos 6 caracteres.");
            }
        }

        Coordenacao coord = req.perfil() == Perfil.SUPERVISOR
            ? resolverCoordenacao(req.coordenacaoId(), req.divisao())
            : null;

        Set<Escola> escolas = new HashSet<>();
        if (req.escolasIds() != null && !req.escolasIds().isEmpty()) {
            escolas.addAll(escolaRepository.findAllById(req.escolasIds()));
        }

        Usuario novo = Usuario.builder()
            .nome(req.nome().trim())
            .email(emailNormalizado)
            .senhaHash(passwordEncoder.encode(senhaEfetiva))
            .perfil(req.perfil())
            .funcao(req.perfil() == Perfil.SUPERVISOR ? req.funcao() : null)
            .coordenacao(coord)
            .divisao(coord != null ? coord.getNome() : null)
            .ativo(true)
            .precisaTrocarSenha(true)
            .ocultarAlertaTrocaSenha(false)
            .escolasVinculadas(escolas)
            .build();

        Usuario salvo = usuarioRepository.save(novo);
        if (coord != null && salvo.getFuncao() == Funcao.COORDENADOR && coord.getCoordenador() == null) {
            coord.setCoordenador(salvo);
            coordenacaoRepository.save(coord);
        }

        return mapper.toUsuarioResponse(salvo);
    }

    @Transactional
    public UsuarioResponse atualizarUsuario(UUID usuarioId, UsuarioUpdateRequest req) {
        Usuario usuario = usuarioRepository.findByIdWithEscolas(usuarioId)
            .orElseThrow(() -> new EntityNotFoundException("Usuário não encontrado."));

        if (req.perfil() == Perfil.SUPERVISOR && req.funcao() == null) {
            throw new BusinessException("Informe a função (COORDENADOR ou SUPERVISOR) para este perfil.");
        }

        Coordenacao coord = req.perfil() == Perfil.SUPERVISOR
            ? resolverCoordenacao(req.coordenacaoId(), req.divisao())
            : null;

        usuario.setNome(req.nome().trim());
        usuario.setPerfil(req.perfil());
        usuario.setFuncao(req.perfil() == Perfil.SUPERVISOR ? req.funcao() : null);
        usuario.setCoordenacao(coord);
        usuario.setDivisao(coord != null ? coord.getNome() : null);
        usuario.setAtivo(req.ativo());

        Usuario salvo = usuarioRepository.save(usuario);
        if (coord != null && salvo.getFuncao() == Funcao.COORDENADOR && coord.getCoordenador() == null) {
            coord.setCoordenador(salvo);
            coordenacaoRepository.save(coord);
        }

        return mapper.toUsuarioResponse(salvo);
    }

    @Transactional
    public void resetarSenha(UUID usuarioId, String novaSenha) {
        Usuario usuario = usuarioRepository.findById(usuarioId)
            .orElseThrow(() -> new EntityNotFoundException("Usuário não encontrado."));
        String senhaFinal = (novaSenha == null || novaSenha.isBlank()) ? SENHA_PADRAO : novaSenha.trim();
        if (senhaFinal.length() < 6) {
            throw new BusinessException("A senha deve ter pelo menos 6 caracteres.");
        }
        usuario.setSenhaHash(passwordEncoder.encode(senhaFinal));
        usuario.setPrecisaTrocarSenha(true);
        usuario.setOcultarAlertaTrocaSenha(false);
        usuarioRepository.save(usuario);
    }

    @Transactional
    public void excluirUsuario(UUID usuarioId, Usuario adminLogado) {
        if (adminLogado == null || adminLogado.getPerfil() != Perfil.ADMIN) {
            throw new AccessDeniedException("Somente administradores podem excluir usuários.");
        }

        Usuario usuario = usuarioRepository.findById(usuarioId)
            .orElseThrow(() -> new EntityNotFoundException("Usuário não encontrado."));

        if (usuario.getId().equals(adminLogado.getId())) {
            throw new BusinessException("Você não pode excluir o próprio usuário administrador autenticado.");
        }

        if (usuario.getPerfil() == Perfil.ADMIN && usuarioRepository.countByPerfil(Perfil.ADMIN) <= 1) {
            throw new BusinessException("Não é possível excluir o único administrador do sistema.");
        }

        entityManager.flush();

        // 1. Limpa referências opcionais que apontam para o usuário
        executarLimpeza("UPDATE configuracoes_prazo SET atualizado_por = NULL WHERE atualizado_por = :uid", usuarioId);
        executarLimpeza("UPDATE solicitacoes_recuperacao_senha SET analisado_por = NULL WHERE analisado_por = :uid", usuarioId);
        executarLimpeza("UPDATE envios_coordenacao SET enviado_por = NULL WHERE enviado_por = :uid", usuarioId);
        executarLimpeza("UPDATE coordenacoes SET coordenador_id = NULL WHERE coordenador_id = :uid", usuarioId);
        executarLimpeza("UPDATE rotinas_semanais SET liberado_por = NULL WHERE liberado_por = :uid", usuarioId);
        executarLimpeza("UPDATE rotinas_semanais SET edicao_analisada_por = NULL WHERE edicao_analisada_por = :uid", usuarioId);

        // 2. Remove notificações, recuperações de senha, versões, itens e rotinas vinculadas ao usuário
        executarLimpeza(
            "DELETE FROM notificacoes WHERE destinatario_id = :uid "
                + "OR rotina_id IN (SELECT id FROM rotinas_semanais WHERE usuario_id = :uid) "
                + "OR recuperacao_senha_id IN (SELECT id FROM solicitacoes_recuperacao_senha WHERE usuario_id = :uid)",
            usuarioId
        );
        executarLimpeza("DELETE FROM solicitacoes_recuperacao_senha WHERE usuario_id = :uid", usuarioId);
        executarLimpeza(
            "DELETE FROM rotina_versoes WHERE rotina_id IN (SELECT id FROM rotinas_semanais WHERE usuario_id = :uid)",
            usuarioId
        );
        executarLimpeza(
            "DELETE FROM itens_rota WHERE rotina_id IN (SELECT id FROM rotinas_semanais WHERE usuario_id = :uid)",
            usuarioId
        );
        executarLimpeza("DELETE FROM rotinas_semanais WHERE usuario_id = :uid", usuarioId);
        executarLimpeza("DELETE FROM supervisor_escolas WHERE usuario_id = :uid", usuarioId);

        // 3. Remove o usuário definitivamente
        executarLimpeza("DELETE FROM usuarios WHERE id = :uid", usuarioId);
        entityManager.clear();
    }

    private void executarLimpeza(String sql, UUID usuarioId) {
        entityManager.createNativeQuery(sql)
            .setParameter("uid", usuarioId)
            .executeUpdate();
    }

    @Transactional
    public UsuarioResponse vincularEscolas(UUID usuarioId, Set<UUID> escolasIds) {
        Usuario usuario = usuarioRepository.findByIdWithEscolas(usuarioId)
            .orElseThrow(() -> new EntityNotFoundException("Usuário não encontrado."));

        List<Escola> escolas = escolaRepository.findAllById(escolasIds);
        if (escolas.size() != escolasIds.size()) {
            throw new BusinessException("Uma ou mais escolas informadas não foram encontradas.");
        }

        usuario.getEscolasVinculadas().clear();
        usuario.getEscolasVinculadas().addAll(escolas);

        return mapper.toUsuarioResponse(usuarioRepository.save(usuario));
    }

    @Transactional(readOnly = true)
    public List<EscolaResponse> listarEscolas() {
        return escolaRepository.findAllByOrderByNomeAsc().stream()
            .map(mapper::toEscolaResponse)
            .toList();
    }

    @Transactional
    public EscolaResponse criarEscola(EscolaRequest req) {
        Escola escola = Escola.builder()
            .nome(req.nome().trim())
            .endereco(req.endereco() != null ? req.endereco().trim() : null)
            .ativa(true)
            .build();

        return mapper.toEscolaResponse(escolaRepository.save(escola));
    }

    @Transactional
    public EscolaResponse atualizarEscola(UUID escolaId, EscolaUpdateRequest req) {
        Escola escola = escolaRepository.findById(escolaId)
            .orElseThrow(() -> new EntityNotFoundException("Escola não encontrada."));

        escola.setNome(req.nome().trim());
        escola.setEndereco(req.endereco() != null ? req.endereco().trim() : null);
        escola.setAtiva(req.ativa());

        return mapper.toEscolaResponse(escolaRepository.save(escola));
    }

    @Transactional
    public void excluirEscola(UUID escolaId, Usuario adminLogado) {
        if (adminLogado == null || adminLogado.getPerfil() != Perfil.ADMIN) {
            throw new AccessDeniedException("Somente administradores podem excluir escolas.");
        }

        escolaRepository.findById(escolaId)
            .orElseThrow(() -> new EntityNotFoundException("Escola não encontrada."));

        entityManager.flush();

        executarLimpeza("UPDATE itens_rota SET escola_id = NULL WHERE escola_id = :uid", escolaId);
        executarLimpeza("DELETE FROM supervisor_escolas WHERE escola_id = :uid", escolaId);
        executarLimpeza("DELETE FROM escolas WHERE id = :uid", escolaId);

        entityManager.clear();
    }

    // =========================================================================
    // RECUPERAÇÃO DE SENHA (SOLICITADA NO LOGIN -> NOTIFICAÇÃO AO ADMIN)
    // =========================================================================

    @Transactional
    public void solicitarRecuperacaoSenha(EsqueciSenhaRequest req) {
        String email = req.email().trim().toLowerCase();
        Usuario usuario = usuarioRepository.findByEmail(email)
            .orElseThrow(() -> new BusinessException("Nenhum usuário encontrado com este e-mail."));

        if (!Boolean.TRUE.equals(usuario.getAtivo())) {
            throw new BusinessException("Esta conta está inativa. Procure o administrador do sistema.");
        }

        if (recuperacaoRepository.existsByUsuarioIdAndStatus(usuario.getId(), StatusSolicitacao.PENDENTE)) {
            throw new BusinessException("Já existe uma solicitação de recuperação pendente para este e-mail. Aguarde a aprovação do administrador.");
        }

        SolicitacaoRecuperacaoSenha sol = SolicitacaoRecuperacaoSenha.builder()
            .usuario(usuario)
            .observacao(req.observacao() != null && !req.observacao().isBlank() ? req.observacao().trim() : null)
            .status(StatusSolicitacao.PENDENTE)
            .criadoEm(LocalDateTime.now(ZONE_BR))
            .build();

        SolicitacaoRecuperacaoSenha salva = recuperacaoRepository.save(sol);
        notificacaoService.notificarAdminsRecuperacaoSenha(salva);
    }

    @Transactional(readOnly = true)
    public List<RecuperacaoSenhaResponse> listarRecuperacoesSenha() {
        return recuperacaoRepository.findAllByOrderByCriadoEmDesc().stream()
            .map(this::toRecuperacaoResponse)
            .toList();
    }

    @Transactional
    public RecuperacaoSenhaResponse aprovarRecuperacaoSenha(UUID solicitacaoId, Usuario admin) {
        if (admin == null || admin.getPerfil() != Perfil.ADMIN) {
            throw new AccessDeniedException("Somente administradores podem aprovar recuperação de senha.");
        }

        SolicitacaoRecuperacaoSenha sol = recuperacaoRepository.findDetailedById(solicitacaoId)
            .orElseThrow(() -> new EntityNotFoundException("Solicitação de recuperação não encontrada."));

        if (sol.getStatus() != StatusSolicitacao.PENDENTE) {
            throw new BusinessException("Esta solicitação já foi analisada.");
        }

        Usuario usuario = sol.getUsuario();
        usuario.setSenhaHash(passwordEncoder.encode(SENHA_PADRAO));
        usuario.setPrecisaTrocarSenha(true);
        usuario.setOcultarAlertaTrocaSenha(false);
        usuarioRepository.save(usuario);

        sol.setStatus(StatusSolicitacao.APROVADA);
        sol.setAnalisadoPor(admin);
        sol.setAnalisadoEm(LocalDateTime.now(ZONE_BR));
        SolicitacaoRecuperacaoSenha salva = recuperacaoRepository.save(sol);

        notificacaoService.marcarLidasPorRecuperacao(salva.getId());
        return toRecuperacaoResponse(salva);
    }

    @Transactional
    public void recusarRecuperacaoSenha(UUID solicitacaoId, String motivo, Usuario admin) {
        if (admin == null || admin.getPerfil() != Perfil.ADMIN) {
            throw new AccessDeniedException("Somente administradores podem recusar recuperação de senha.");
        }

        SolicitacaoRecuperacaoSenha sol = recuperacaoRepository.findDetailedById(solicitacaoId)
            .orElseThrow(() -> new EntityNotFoundException("Solicitação de recuperação não encontrada."));

        if (sol.getStatus() != StatusSolicitacao.PENDENTE) {
            throw new BusinessException("Esta solicitação já foi analisada.");
        }

        sol.setStatus(StatusSolicitacao.RECUSADA);
        sol.setMotivoRecusa(motivo != null && !motivo.isBlank() ? motivo.trim() : null);
        sol.setAnalisadoPor(admin);
        sol.setAnalisadoEm(LocalDateTime.now(ZONE_BR));
        recuperacaoRepository.save(sol);

        notificacaoService.marcarLidasPorRecuperacao(sol.getId());
    }

    private Coordenacao resolverCoordenacao(UUID coordenacaoId, String divisaoFallback) {
        if (coordenacaoId != null) {
            return coordenacaoRepository.findById(coordenacaoId)
                .orElseThrow(() -> new EntityNotFoundException("Coordenação informada não encontrada."));
        }
        if (divisaoFallback != null && !divisaoFallback.isBlank()) {
            return coordenacaoRepository.findByNomeIgnoreCase(divisaoFallback.trim()).orElse(null);
        }
        return null;
    }

    private RecuperacaoSenhaResponse toRecuperacaoResponse(SolicitacaoRecuperacaoSenha s) {
        Usuario u = s.getUsuario();
        return new RecuperacaoSenhaResponse(
            s.getId(),
            u.getId(),
            u.getNome(),
            u.getEmail(),
            u.getPerfil(),
            u.getFuncao(),
            u.getCoordenacaoNomeSeguro(),
            s.getObservacao(),
            s.getStatus(),
            s.getMotivoRecusa(),
            s.getAnalisadoPor() != null ? s.getAnalisadoPor().getNome() : null,
            s.getCriadoEm(),
            s.getAnalisadoEm()
        );
    }
}
