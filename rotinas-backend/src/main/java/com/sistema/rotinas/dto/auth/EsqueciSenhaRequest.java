package com.sistema.rotinas.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record EsqueciSenhaRequest(
    @NotBlank(message = "Informe o e-mail cadastrado.")
    @Email(message = "Informe um e-mail válido.")
    String email,
    @Size(max = 500, message = "A observação deve ter no máximo 500 caracteres.")
    String observacao
) {}
