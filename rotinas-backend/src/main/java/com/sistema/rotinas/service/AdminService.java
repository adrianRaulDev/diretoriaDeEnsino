package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.Coordenacao;
import com.sistema.rotinas.domain.entity.Escola;
import com.sistema.rotinas.domain.entity.SolicitacaoAcesso;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;
import com.sistema.rotinas.domain.enums.StatusSolicitacao;
import com.sistema.rotinas.dto.admin.*;
import com.sistema.rotinas.dto.auth.SolicitacaoAcessoRequest;
import com.sistema.rotinas.exception.BusinessException;
import com.sistema.rotinas.mapper.DomainMapper;
import com.sistema.rotinas.repository.CoordenacaoRepository;
import com.sistema.rotinas.repository.EscolaRepository;
import com.sistema.rotinas.repository.SolicitacaoAcessoRepository;
import com.sistema.rotinas.repository.UsuarioRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.security.access.AccessDeniedException;
import lombok.RequiredArgsConstructor;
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

    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");

    private final UsuarioRepository usuarioRepository;
    private final EscolaRepository escolaRepository;
    private final CoordenacaoRepository coordenacaoRepository;
    private final SolicitacaoAcessoRepository solicitacaoRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final EmailTemplateService templateService;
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
            .senhaHash(passwordEncoder.encode(req.senha()))
            .perfil(req.perfil())
            .funcao(req.perfil() == Perfil.SUPERVISOR ? req.funcao() : null)
            .coordenacao(coord)
            .divisao(coord != null ? coord.getNome() : null)
            .ativo(true)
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
        usuario.setSenhaHash(passwordEncoder.encode(novaSenha));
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
        executarLimpeza("UPDATE solicitacoes_acesso SET analisado_por = NULL WHERE analisado_por = :uid", usuarioId);
        executarLimpeza("UPDATE envios_coordenacao SET enviado_por = NULL WHERE enviado_por = :uid", usuarioId);
        executarLimpeza("UPDATE coordenacoes SET coordenador_id = NULL WHERE coordenador_id = :uid", usuarioId);
        executarLimpeza("UPDATE rotinas_semanais SET liberado_por = NULL WHERE liberado_por = :uid", usuarioId);
        executarLimpeza("UPDATE rotinas_semanais SET edicao_analisada_por = NULL WHERE edicao_analisada_por = :uid", usuarioId);

        // 2. Remove notificações, versões, itens e rotinas vinculadas ao usuário
        executarLimpeza(
            "DELETE FROM notificacoes WHERE destinatario_id = :uid "
                + "OR rotina_id IN (SELECT id FROM rotinas_semanais WHERE usuario_id = :uid)",
            usuarioId
        );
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

        // Preserva o texto de local_descricao nas rotinas históricas, removendo apenas a FK para evitar erro de integridade ou órfãos
        executarLimpeza("UPDATE itens_rota SET escola_id = NULL WHERE escola_id = :uid", escolaId);
        executarLimpeza("DELETE FROM supervisor_escolas WHERE escola_id = :uid", escolaId);
        executarLimpeza("DELETE FROM escolas WHERE id = :uid", escolaId);

        entityManager.clear();
    }

    @Transactional
    public void registrarSolicitacaoAcesso(SolicitacaoAcessoRequest req) {
        if (req.perfilSolicitado() == Perfil.ADMIN) {
            throw new BusinessException("Não é permitido solicitar perfil de administrador.");
        }
        if (req.perfilSolicitado() == Perfil.SUPERVISOR && req.funcaoSolicitada() == null) {
            throw new BusinessException("Selecione a função (Coordenador ou Supervisor).");
        }

        String email = req.email().trim().toLowerCase();
        if (usuarioRepository.existsByEmail(email)) {
            throw new BusinessException("Este e-mail já possui cadastro ativo no sistema.");
        }
        if (solicitacaoRepository.existsByEmailAndStatus(email, StatusSolicitacao.PENDENTE)) {
            throw new BusinessException("Já existe uma solicitação pendente para este e-mail.");
        }

        Coordenacao coord = req.perfilSolicitado() == Perfil.SUPERVISOR
            ? resolverCoordenacao(req.coordenacaoId(), req.divisaoSolicitada())
            : null;

        SolicitacaoAcesso sol = SolicitacaoAcesso.builder()
            .nome(req.nome().trim())
            .email(email)
            .senhaHash(passwordEncoder.encode(req.senha()))
            .perfilSolicitado(req.perfilSolicitado())
            .funcaoSolicitada(req.perfilSolicitado() == Perfil.SUPERVISOR ? req.funcaoSolicitada() : null)
            .coordenacaoSolicitada(coord)
            .divisaoSolicitada(coord != null ? coord.getNome() : null)
            .observacao(req.observacao() != null ? req.observacao().trim() : null)
            .status(StatusSolicitacao.PENDENTE)
            .criadoEm(LocalDateTime.now(ZONE_BR))
            .build();

        solicitacaoRepository.save(sol);
    }

    @Transactional(readOnly = true)
    public List<SolicitacaoAcessoResponse> listarSolicitacoes() {
        return solicitacaoRepository.findAllByOrderByCriadoEmDesc().stream()
            .map(this::toSolicitacaoResponse)
            .toList();
    }

    @Transactional
    public UsuarioResponse aprovarSolicitacao(UUID solicitacaoId, Set<UUID> escolasIds, Usuario admin) {
        SolicitacaoAcesso sol = solicitacaoRepository.findById(solicitacaoId)
            .orElseThrow(() -> new EntityNotFoundException("Solicitação não encontrada."));

        if (sol.getStatus() != StatusSolicitacao.PENDENTE) {
            throw new BusinessException("Esta solicitação já foi analisada.");
        }
        if (usuarioRepository.existsByEmail(sol.getEmail())) {
            throw new BusinessException("Já existe um usuário com este e-mail.");
        }

        Set<Escola> escolas = new HashSet<>();
        if (escolasIds != null && !escolasIds.isEmpty()) {
            escolas.addAll(escolaRepository.findAllById(escolasIds));
        }

        Coordenacao coord = sol.getCoordenacaoSolicitada();
        if (coord == null && sol.getDivisaoSolicitada() != null && !sol.getDivisaoSolicitada().isBlank()) {
            coord = coordenacaoRepository.findByNomeIgnoreCase(sol.getDivisaoSolicitada().trim()).orElse(null);
        }

        Usuario novo = Usuario.builder()
            .nome(sol.getNome())
            .email(sol.getEmail())
            .senhaHash(sol.getSenhaHash())
            .perfil(sol.getPerfilSolicitado())
            .funcao(sol.getFuncaoSolicitada())
            .coordenacao(coord)
            .divisao(coord != null ? coord.getNome() : sol.getDivisaoSolicitada())
            .ativo(true)
            .escolasVinculadas(escolas)
            .build();

        Usuario salvo = usuarioRepository.save(novo);
        if (coord != null && salvo.getFuncao() == Funcao.COORDENADOR && coord.getCoordenador() == null) {
            coord.setCoordenador(salvo);
            coordenacaoRepository.save(coord);
        }

        sol.setStatus(StatusSolicitacao.APROVADA);
        sol.setAnalisadoPor(admin);
        sol.setAnalisadoEm(LocalDateTime.now(ZONE_BR));
        solicitacaoRepository.save(sol);

        String html = templateService.templateContaAprovada(
            salvo.getNome(), salvo.getEmail(), salvo.getPerfil().name(), emailService.resolverAppUrlAtual()
        );
        emailService.enviarHtmlAssincrono(salvo.getEmail(), "[Rotinas] Seu acesso foi aprovado!", html);

        return mapper.toUsuarioResponse(salvo);
    }

    @Transactional
    public void recusarSolicitacao(UUID solicitacaoId, String motivo, Usuario admin) {
        SolicitacaoAcesso sol = solicitacaoRepository.findById(solicitacaoId)
            .orElseThrow(() -> new EntityNotFoundException("Solicitação não encontrada."));

        if (sol.getStatus() != StatusSolicitacao.PENDENTE) {
            throw new BusinessException("Esta solicitação já foi analisada.");
        }

        sol.setStatus(StatusSolicitacao.RECUSADA);
        sol.setMotivoRecusa(motivo != null ? motivo.trim() : null);
        sol.setAnalisadoPor(admin);
        sol.setAnalisadoEm(LocalDateTime.now(ZONE_BR));
        solicitacaoRepository.save(sol);

        String html = templateService.templateContaRecusada(sol.getNome(), sol.getMotivoRecusa());
        emailService.enviarHtmlAssincrono(sol.getEmail(), "[Rotinas] Atualização da sua solicitação de acesso", html);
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

    private SolicitacaoAcessoResponse toSolicitacaoResponse(SolicitacaoAcesso s) {
        UUID coordId = s.getCoordenacaoSolicitada() != null ? s.getCoordenacaoSolicitada().getId() : null;
        String coordNome = s.getCoordenacaoSolicitada() != null
            ? s.getCoordenacaoSolicitada().getNome()
            : s.getDivisaoSolicitada();
        return new SolicitacaoAcessoResponse(
            s.getId(),
            s.getNome(),
            s.getEmail(),
            s.getPerfilSolicitado(),
            s.getFuncaoSolicitada(),
            coordId,
            coordNome,
            coordNome,
            s.getObservacao(),
            s.getStatus(),
            s.getMotivoRecusa(),
            s.getCriadoEm(),
            s.getAnalisadoEm()
        );
    }
}
