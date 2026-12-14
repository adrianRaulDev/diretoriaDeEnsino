package com.sistema.rotinas.domain.entity;

import com.sistema.rotinas.domain.enums.Funcao;
import com.sistema.rotinas.domain.enums.Perfil;
import jakarta.persistence.*;
import lombok.*;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.LocalDateTime;
import java.util.*;

@Entity
@Table(name = "usuarios")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Usuario implements UserDetails {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 150)
    private String nome;

    @Column(nullable = false, unique = true, length = 150)
    private String email;

    @Column(name = "senha_hash", nullable = false)
    private String senhaHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Perfil perfil;

    @Enumerated(EnumType.STRING)
    @Column(length = 30)
    private Funcao funcao;

    @Column(length = 80)
    private String divisao;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "coordenacao_id")
    private Coordenacao coordenacao;

    @Builder.Default
    @Column(nullable = false)
    private Boolean ativo = true;

    @Builder.Default
    @Column(name = "precisa_trocar_senha", nullable = false)
    private Boolean precisaTrocarSenha = false;

    @Builder.Default
    @Column(name = "ocultar_alerta_troca_senha", nullable = false)
    private Boolean ocultarAlertaTrocaSenha = false;

    @Builder.Default
    @Column(name = "criado_em", updatable = false)
    private LocalDateTime criadoEm = LocalDateTime.now();

    @Builder.Default
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "supervisor_escolas",
        joinColumns = @JoinColumn(name = "usuario_id"),
        inverseJoinColumns = @JoinColumn(name = "escola_id")
    )
    private Set<Escola> escolasVinculadas = new HashSet<>();

    public boolean isCoordenador() {
        return perfil == Perfil.SUPERVISOR && funcao == Funcao.COORDENADOR;
    }

    public boolean isGestorDiretoria() {
        return perfil == Perfil.ADMIN || perfil == Perfil.DIRETOR_ENSINO;
    }

    public String getCoordenacaoNomeSeguro() {
        if (coordenacao != null) return coordenacao.getNome();
        return divisao;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        List<GrantedAuthority> roles = new ArrayList<>();
        roles.add(new SimpleGrantedAuthority("ROLE_" + perfil.name()));
        if (isCoordenador()) {
            roles.add(new SimpleGrantedAuthority("ROLE_COORDENADOR"));
        }
        return roles;
    }

    @Override
    public String getPassword() {
        return senhaHash;
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isEnabled() {
        return Boolean.TRUE.equals(ativo);
    }
}
