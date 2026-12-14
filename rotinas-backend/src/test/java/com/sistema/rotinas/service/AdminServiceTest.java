package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.Escola;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;
import com.sistema.rotinas.exception.BusinessException;
import com.sistema.rotinas.mapper.DomainMapper;
import com.sistema.rotinas.repository.CoordenacaoRepository;
import com.sistema.rotinas.repository.EscolaRepository;
import com.sistema.rotinas.repository.SolicitacaoAcessoRepository;
import com.sistema.rotinas.repository.UsuarioRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AdminServiceTest {

    @Mock private UsuarioRepository usuarioRepository;
    @Mock private EscolaRepository escolaRepository;
    @Mock private CoordenacaoRepository coordenacaoRepository;
    @Mock private SolicitacaoAcessoRepository solicitacaoRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private EmailService emailService;
    @Mock private EmailTemplateService templateService;
    @Spy  private DomainMapper mapper = new DomainMapper();
    @Mock private EntityManager entityManager;

    @InjectMocks private AdminService adminService;

    private Usuario admin;
    private Usuario diretor;
    private Usuario supervisor;

    @BeforeEach
    void setUp() {
        admin = Usuario.builder()
            .id(UUID.randomUUID())
            .nome("Administrador")
            .email("admin@rotinas.edu.br")
            .perfil(Perfil.ADMIN)
            .ativo(true)
            .build();

        diretor = Usuario.builder()
            .id(UUID.randomUUID())
            .nome("Diretor de Ensino")
            .email("diretor@rotinas.edu.br")
            .perfil(Perfil.DIRETOR_ENSINO)
            .ativo(true)
            .build();

        supervisor = Usuario.builder()
            .id(UUID.randomUUID())
            .nome("Supervisor Teste")
            .email("sup@rotinas.edu.br")
            .perfil(Perfil.SUPERVISOR)
            .funcao(Funcao.SUPERVISOR)
            .ativo(true)
            .build();
    }

    @Test
    @DisplayName("Deve permitir ao ADMIN excluir usuário e limpar referências dependentes")
    void deveExcluirUsuarioQuandoSolicitadoPorAdmin() {
        Query mockQuery = mock(Query.class);
        when(usuarioRepository.findById(supervisor.getId())).thenReturn(Optional.of(supervisor));
        when(entityManager.createNativeQuery(anyString())).thenReturn(mockQuery);
        when(mockQuery.setParameter(eq("uid"), eq(supervisor.getId()))).thenReturn(mockQuery);
        when(mockQuery.executeUpdate()).thenReturn(1);

        adminService.excluirUsuario(supervisor.getId(), admin);

        verify(entityManager).flush();
        verify(entityManager, times(12)).createNativeQuery(anyString());
        verify(entityManager).clear();
    }

    @Test
    @DisplayName("Deve impedir que perfil não-ADMIN exclua usuários")
    void deveBloquearExclusaoPorNaoAdmin() {
        assertThatThrownBy(() -> adminService.excluirUsuario(supervisor.getId(), diretor))
            .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(entityManager);
    }

    @Test
    @DisplayName("Deve impedir que o administrador exclua a própria conta")
    void deveBloquearAutoExclusao() {
        when(usuarioRepository.findById(admin.getId())).thenReturn(Optional.of(admin));

        assertThatThrownBy(() -> adminService.excluirUsuario(admin.getId(), admin))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("próprio usuário");
    }

    @Test
    @DisplayName("Deve impedir exclusão do único administrador do sistema")
    void deveBloquearExclusaoDoUnicoAdmin() {
        Usuario outroAdmin = Usuario.builder()
            .id(UUID.randomUUID())
            .nome("Outro Admin")
            .email("admin2@rotinas.edu.br")
            .perfil(Perfil.ADMIN)
            .ativo(true)
            .build();

        when(usuarioRepository.findById(outroAdmin.getId())).thenReturn(Optional.of(outroAdmin));
        when(usuarioRepository.countByPerfil(Perfil.ADMIN)).thenReturn(1L);

        assertThatThrownBy(() -> adminService.excluirUsuario(outroAdmin.getId(), admin))
            .isInstanceOf(BusinessException.class)
            .hasMessageContaining("único administrador");
    }

    @Test
    @DisplayName("Deve permitir ao ADMIN excluir escola preservando local_descricao nas rotinas")
    void deveExcluirEscolaQuandoSolicitadoPorAdmin() {
        Escola escola = Escola.builder().id(UUID.randomUUID()).nome("U.E. Teste").ativa(true).build();
        Query mockQuery = mock(Query.class);
        when(escolaRepository.findById(escola.getId())).thenReturn(Optional.of(escola));
        when(entityManager.createNativeQuery(anyString())).thenReturn(mockQuery);
        when(mockQuery.setParameter(eq("uid"), eq(escola.getId()))).thenReturn(mockQuery);
        when(mockQuery.executeUpdate()).thenReturn(1);

        adminService.excluirEscola(escola.getId(), admin);

        verify(entityManager).flush();
        verify(entityManager, times(3)).createNativeQuery(anyString());
        verify(entityManager).clear();
    }

    @Test
    @DisplayName("Deve impedir que perfil não-ADMIN exclua escola")
    void deveBloquearExclusaoDeEscolaPorNaoAdmin() {
        assertThatThrownBy(() -> adminService.excluirEscola(UUID.randomUUID(), diretor))
            .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(entityManager);
    }
}
