package com.sistema.rotinas.exception;

import jakarta.persistence.EntityNotFoundException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.time.Instant;
import java.util.Map;
import java.util.stream.Collectors;

@RestControllerAdvice
public class GlobalExceptionHandler {

    public record ApiError(
        String code,
        String message,
        int status,
        Instant timestamp,
        Map<String, String> fields
    ) {}

    @ExceptionHandler(PrazoExpiradoException.class)
    public ResponseEntity<ApiError> handlePrazoExpirado(PrazoExpiradoException ex) {
        return build(HttpStatus.UNPROCESSABLE_ENTITY, "PRAZO_EXPIRADO", ex.getMessage(), null);
    }

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiError> handleBusiness(BusinessException ex) {
        return build(HttpStatus.BAD_REQUEST, "REGRA_NEGOCIO", ex.getMessage(), null);
    }

    @ExceptionHandler(EntityNotFoundException.class)
    public ResponseEntity<ApiError> handleNotFound(EntityNotFoundException ex) {
        return build(HttpStatus.NOT_FOUND, "NAO_ENCONTRADO", ex.getMessage(), null);
    }

    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<ApiError> handleBadCredentials(BadCredentialsException ex) {
        return build(HttpStatus.UNAUTHORIZED, "CREDENCIAIS_INVALIDAS", "E-mail ou senha inválidos.", null);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiError> handleAccessDenied(AccessDeniedException ex) {
        return build(HttpStatus.FORBIDDEN, "ACESSO_NEGADO", "Você não tem permissão para esta ação.", null);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> fields = ex.getBindingResult().getFieldErrors().stream()
            .collect(Collectors.toMap(
                FieldError::getField,
                fe -> fe.getDefaultMessage() != null ? fe.getDefaultMessage() : "Inválido",
                (a, b) -> a
            ));
        return build(HttpStatus.BAD_REQUEST, "ERRO_VALIDACAO", "Verifique os campos obrigatórios.", fields);
    }

    private ResponseEntity<ApiError> build(HttpStatus status, String code, String msg, Map<String, String> fields) {
        return ResponseEntity.status(status)
            .body(new ApiError(code, msg, status.value(), Instant.now(), fields));
    }
}
