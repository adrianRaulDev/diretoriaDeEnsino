CREATE TABLE usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome VARCHAR(150) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    senha_hash VARCHAR(255) NOT NULL,
    perfil VARCHAR(30) NOT NULL CHECK (perfil IN ('ADMIN', 'DIRETOR_ENSINO', 'SUPERVISOR')),
    funcao VARCHAR(30) CHECK (funcao IN ('COORDENADOR', 'SUPERVISOR')),
    ativo BOOLEAN DEFAULT TRUE,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE escolas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome VARCHAR(180) NOT NULL,
    endereco VARCHAR(255),
    ativa BOOLEAN DEFAULT TRUE
);

CREATE TABLE supervisor_escolas (
    usuario_id UUID REFERENCES usuarios(id) ON DELETE CASCADE,
    escola_id UUID REFERENCES escolas(id) ON DELETE CASCADE,
    PRIMARY KEY (usuario_id, escola_id)
);

CREATE TABLE rotinas_semanais (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id),
    data_inicio_semana DATE NOT NULL,
    prazo_limite TIMESTAMP NOT NULL,
    status VARCHAR(30) NOT NULL CHECK (
        status IN (
            'RASCUNHO',
            'ENTREGUE_NO_PRAZO',
            'AGUARDANDO_LIBERACAO',
            'LIBERADO_ATRASO',
            'ENTREGUE_FORA_DO_PRAZO'
        )
    ),
    justificativa_atraso TEXT,
    liberado_por UUID REFERENCES usuarios(id),
    data_liberacao TIMESTAMP,
    data_envio TIMESTAMP,
    CONSTRAINT uk_usuario_semana UNIQUE (usuario_id, data_inicio_semana)
);

CREATE TABLE itens_rota (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rotina_id UUID NOT NULL REFERENCES rotinas_semanais(id) ON DELETE CASCADE,
    dia_semana VARCHAR(15) NOT NULL CHECK (dia_semana IN ('SEGUNDA', 'TERCA', 'QUARTA', 'QUINTA', 'SEXTA')),
    data_atividade DATE NOT NULL,
    turno VARCHAR(15) NOT NULL CHECK (turno IN ('MATUTINO', 'VESPERTINO')),
    acao VARCHAR(30) NOT NULL CHECK (acao IN ('ACOMPANHAMENTO', 'FORMACAO', 'PLANEJAMENTO', 'REUNIAO')),
    escola_id UUID REFERENCES escolas(id),
    local_descricao VARCHAR(200) NOT NULL,
    deslocamento VARCHAR(20) NOT NULL CHECK (deslocamento IN ('APLICA', 'NAO_SE_APLICA')),
    descricao TEXT NOT NULL,
    CONSTRAINT uk_rotina_dia_turno UNIQUE (rotina_id, dia_semana, turno)
);

CREATE TABLE notificacoes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    destinatario_id UUID NOT NULL REFERENCES usuarios(id),
    rotina_id UUID REFERENCES rotinas_semanais(id) ON DELETE CASCADE,
    tipo VARCHAR(40) NOT NULL CHECK (
        tipo IN ('ROTINA_ENVIADA', 'SOLICITACAO_REABERTURA', 'REABERTURA_LIBERADA')
    ),
    mensagem TEXT NOT NULL,
    lida BOOLEAN DEFAULT FALSE,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_rotinas_semana_status ON rotinas_semanais (data_inicio_semana, status);
CREATE INDEX idx_itens_rota_escola_data ON itens_rota (escola_id, data_atividade);
CREATE INDEX idx_notificacoes_destinatario ON notificacoes (destinatario_id, lida);
