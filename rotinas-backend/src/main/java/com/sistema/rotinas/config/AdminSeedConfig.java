package com.sistema.rotinas.config;

import com.sistema.rotinas.domain.entity.Usuario;
import com.sistema.rotinas.domain.enums.Perfil;
import com.sistema.rotinas.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Slf4j
@Configuration
@RequiredArgsConstructor
public class AdminSeedConfig {

    @Value("${app.seed.admin-nome:Administrador do Sistema}")
    private String adminNome;

    @Value("${app.seed.admin-email:admin@rotinas.edu.br}")
    private String adminEmail;

    @Value("${app.seed.admin-senha:Admin@123}")
    private String adminSenha;

    @Bean
    public CommandLineRunner seedInitialAdmin(
        UsuarioRepository usuarioRepository,
        PasswordEncoder passwordEncoder
    ) {
        return args -> {
            String email = adminEmail.trim().toLowerCase();
            if (usuarioRepository.existsByEmail(email)) {
                return;
            }

            Usuario admin = Usuario.builder()
                .nome(adminNome)
                .email(email)
                .senhaHash(passwordEncoder.encode(adminSenha))
                .perfil(Perfil.ADMIN)
                .ativo(true)
                .build();

            usuarioRepository.save(admin);
            log.info("Usuário ADMIN inicial criado com sucesso: {}", email);
        };
    }
}
