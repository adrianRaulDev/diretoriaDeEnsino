package com.sistema.rotinas.service;

import com.sistema.rotinas.domain.entity.Escola;
import com.sistema.rotinas.domain.entity.SolicitacaoRecuperacaoSenha;
import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;
import com.sistema.rotinas.domain.enums.StatusSolicitacao;
import com.sistema.rotinas.dto.admin.RecuperacaoSenhaResponse;
import com.sistema.rotinas.dto.admin.UsuarioCreateRequest;
import com.sistema.rotinas.dto.auth.EsqueciSenhaRequest;
import com.sistema.rotinas.exception.BusinessException;
import com.sistema.rotinas.mapper.DomainMapper;
import com.sistema.rotinas.repository.CoordenacaoRepository;
import com.sistema.rotinas.repository.EscolaRepository;
import com.sistema.rotinas.repository.SolicitacaoRecuperacaoSenhaRepository;
import com.sistema.rotinas.repository.UsuarioRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AdminServiceTest {

    @Mock private UsuarioRepository usuarioRepository;
    @Mock private EscolaRepository escolaRepository;
    @Mock private CoordenacaoRepository coordenacaoRepository;
    @Mock private SolicitacaoRecuperacaoSenhaRepository recuperacaoRepository;
    @Mock private NotificacaoService notificacaoService;
    @Mock private PasswordEncoder passwordEncoder;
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
            .precisaTrocarSenha(false)
            .ocultarAlertaTrocaSenha(true)
            .build();
    }

    @Test
    @DisplayName("Deve criar usuário com senha padrão 12345678 e flag precisaTrocarSenha=true quando senha não for informada")
    void deveCriarUsuarioComSenhaPadraoEAlertaTroca() {
        when(usuarioRepository.existsByEmail("novo@rotinas.edu.br")).thenReturn(false);
        when(passwordEncoder.encode("12345678")).thenReturn("hash_12345678");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(inv -> {
            Usuario u = inv.getArgument(0);
            u.setId(UUID.randomUUID());
            return u;
        });

        adminService.criarUsuario(new UsuarioCreateRequest(
            "Novo Supervisor", "novo@rotinas.edu.br", null, Perfil.SUPERVISOR, Funcao.SUPERVISOR, null, null, Set.of()
        ));

        ArgumentCaptor<Usuario> captor = ArgumentCaptor.forClass(Usuario.class);
        verify(usuarioRepository).save(captor.capture());
        Usuario salvo = captor.getValue();
        assertThat(salvo.getSenhaHash()).isEqualTo("hash_12345678");
        assertThat(salvo.getPrecisaTrocarSenha()).isTrue();
        assertThat(salvo.getOcultarAlertaTrocaSenha()).isFalse();
    }

    @Test
    @DisplayName("Deve registrar solicitação de recuperação de senha e notificar administradores")
    void deveRegistrarRecuperacaoENotificarAdmins() {
        when(usuarioRepository.findByEmail("sup@rotinas.edu.br")).thenReturn(Optional.of(supervisor));
        when(recuperacaoRepository.existsByUsuarioIdAndStatus(supervisor.getId(), StatusSolicitacao.PENDENTE))
            .thenReturn(false);
        when(recuperacaoRepository.save(any(SolicitacaoRecuperacaoSenha.class))).thenAnswer(inv -> {
            SolicitacaoRecuperacaoSenha s = inv.getArgument(0);
            s.setId(UUID.randomUUID());
            return s;
        });

        adminService.solicitarRecuperacaoSenha(new EsqueciSenhaRequest("sup@rotinas.edu.br", "Esqueci minha senha"));

        verify(recuperacaoRepository).save(any(SolicitacaoRecuperacaoSenha.class));
        verify(notificacaoService).notificarAdminsRecuperacaoSenha(any(SolicitacaoRecuperacaoSenha.class));
    }

    @Test
    @DisplayName("Ao aprovar recuperação, deve redefinir senha para 12345678 e reativar alerta de troca de senha")
    void deveAprovarRecuperacaoRedefinindoParaSenhaPadrao() {
        UUID recId = UUID.randomUUID();
        SolicitacaoRecuperacaoSenha sol = SolicitacaoRecuperacaoSenha.builder()
            .id(recId)
            .usuario(supervisor)
            .status(StatusSolicitacao.PENDENTE)
            .build();

        when(recuperacaoRepository.findDetailedById(recId)).thenReturn(Optional.of(sol));
        when(passwordEncoder.encode("12345678")).thenReturn("hash_padrao");
        when(recuperacaoRepository.save(any(SolicitacaoRecuperacaoSenha.class))).thenAnswer(inv -> inv.getArgument(0));

        RecuperacaoSenhaResponse res = adminService.aprovarRecuperacaoSenha(recId, admin);

        assertThat(res.status()).isEqualTo(StatusSolicitacao.APROVADA);
        assertThat(supervisor.getSenhaHash()).isEqualTo("hash_padrao");
        assertThat(supervisor.getPrecisaTrocarSenha()).isTrue();
        assertThat(supervisor.getOcultarAlertaTrocaSenha()).isFalse();
        verify(notificacaoService).marcarLidasPorRecuperacao(recId);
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
        verify(entityManager, times(13)).createNativeQuery(anyString());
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
}
