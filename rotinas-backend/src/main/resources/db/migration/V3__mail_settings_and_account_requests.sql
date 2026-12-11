CREATE TABLE configuracoes_email (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    ativo BOOLEAN NOT NULL DEFAULT FALSE,
    host VARCHAR(180),
    porta INTEGER NOT NULL DEFAULT 587,
    usuario VARCHAR(180),
    senha VARCHAR(255),
    remetente_email VARCHAR(180),
    remetente_nome VARCHAR(120) NOT NULL DEFAULT 'Sistema de Rotinas',
    usar_tls BOOLEAN NOT NULL DEFAULT TRUE,
    usar_ssl BOOLEAN NOT NULL DEFAULT FALSE,
    app_url VARCHAR(255),
    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO configuracoes_email (id, ativo, porta, remetente_nome, usar_tls, usar_ssl)
VALUES (1, FALSE, 587, 'Sistema de Rotinas', TRUE, FALSE);

CREATE TABLE solicitacoes_acesso (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL,
    senha_hash VARCHAR(255) NOT NULL,
    perfil_solicitado VARCHAR(30) NOT NULL CHECK (perfil_solicitado IN ('DIRETOR_ENSINO', 'SUPERVISOR')),
    funcao_solicitada VARCHAR(30) CHECK (funcao_solicitada IN ('COORDENADOR', 'SUPERVISOR')),
    observacao TEXT,
    status VARCHAR(20) NOT NULL CHECK (status IN ('PENDENTE', 'APROVADA', 'RECUSADA')),
    motivo_recusa TEXT,
    analisado_por UUID REFERENCES usuarios(id),
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    analisado_em TIMESTAMP
);

CREATE INDEX idx_solicitacoes_status ON solicitacoes_acesso (status, criado_em DESC);
