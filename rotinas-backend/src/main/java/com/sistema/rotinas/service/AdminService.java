package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.Escola;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.Perfil;
import com.sistema.rotinas.dto.admin.*;
import com.sistema.rotinas.exception.BusinessException;
import com.sistema.rotinas.mapper.DomainMapper;
import com.sistema.rotinas.repository.EscolaRepository;
import com.sistema.rotinas.repository.UsuarioRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UsuarioRepository usuarioRepository;
    private final EscolaRepository escolaRepository;
    private final PasswordEncoder passwordEncoder;
    private final DomainMapper mapper;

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

        Set<Escola> escolas = new HashSet<>();
        if (req.escolasIds() != null && !req.escolasIds().isEmpty()) {
            escolas.addAll(escolaRepository.findAllById(req.escolasIds()));
        }

        Usuario novo = Usuario.builder()
            .nome(req.nome().trim())
            .email(emailNormalizado)
            .senhaHash(passwordEncoder.encode(req.senha()))
            .perfil(req.perfil())
            .funcao(req.funcao())
            .ativo(true)
            .escolasVinculadas(escolas)
            .build();

        return mapper.toUsuarioResponse(usuarioRepository.save(novo));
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
        return escolaRepository.findByAtivaTrueOrderByNomeAsc().stream()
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
}
