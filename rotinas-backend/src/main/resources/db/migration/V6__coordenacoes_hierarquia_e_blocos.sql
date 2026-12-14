-- 1. Tabela de Coordenações (substitui o campo texto divisao, com prazo interno e coordenador responsável)
CREATE TABLE IF NOT EXISTS coordenacoes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome VARCHAR(120) NOT NULL UNIQUE,
    coordenador_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    prazo_interno_dia_offset INTEGER NOT NULL DEFAULT -1,
    prazo_interno_hora TIME NOT NULL DEFAULT '18:00:00',
    ativa BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Vincula usuarios e solicitacoes_acesso a coordenacoes
ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS coordenacao_id UUID REFERENCES coordenacoes(id) ON DELETE SET NULL;

ALTER TABLE solicitacoes_acesso
    ADD COLUMN IF NOT EXISTS coordenacao_solicitada_id UUID REFERENCES coordenacoes(id) ON DELETE SET NULL;

-- 3. Migra automaticamente os valores existentes de divisao / divisao_solicitada para coordenacoes
INSERT INTO coordenacoes (nome)
SELECT DISTINCT TRIM(divisao)
FROM usuarios
WHERE divisao IS NOT NULL AND TRIM(divisao) <> ''
ON CONFLICT (nome) DO NOTHING;

INSERT INTO coordenacoes (nome)
SELECT DISTINCT TRIM(divisao_solicitada)
FROM solicitacoes_acesso
WHERE divisao_solicitada IS NOT NULL AND TRIM(divisao_solicitada) <> ''
ON CONFLICT (nome) DO NOTHING;

-- Garante coordenações iniciais caso o banco ainda não possua divisões cadastradas
INSERT INTO coordenacoes (nome)
SELECT v.nome
FROM (VALUES ('Anos Iniciais'), ('Anos Finais'), ('Educação Especial')) AS v(nome)
WHERE NOT EXISTS (SELECT 1 FROM coordenacoes)
ON CONFLICT (nome) DO NOTHING;

-- Atualiza FK coordenacao_id nos usuários existentes com base na divisao migrada
UPDATE usuarios u
SET coordenacao_id = c.id
FROM coordenacoes c
WHERE u.coordenacao_id IS NULL
  AND u.divisao IS NOT NULL
  AND TRIM(u.divisao) = c.nome;

UPDATE solicitacoes_acesso s
SET coordenacao_solicitada_id = c.id
FROM coordenacoes c
WHERE s.coordenacao_solicitada_id IS NULL
  AND s.divisao_solicitada IS NOT NULL
  AND TRIM(s.divisao_solicitada) = c.nome;

-- Vincula automaticamente o primeiro COORDENADOR ativo de cada coordenação como responsável
UPDATE coordenacoes c
SET coordenador_id = sub.id
FROM (
    SELECT DISTINCT ON (coordenacao_id) id, coordenacao_id
    FROM usuarios
    WHERE coordenacao_id IS NOT NULL
      AND perfil = 'SUPERVISOR'
      AND funcao = 'COORDENADOR'
      AND ativo = TRUE
    ORDER BY coordenacao_id, criado_em ASC
) sub
WHERE c.id = sub.coordenacao_id
  AND c.coordenador_id IS NULL;

-- 4. Tabela de envios de bloco semanal por Coordenação (Coordenador -> Diretor de Ensino)
CREATE TABLE IF NOT EXISTS envios_coordenacao (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    coordenacao_id UUID NOT NULL REFERENCES coordenacoes(id) ON DELETE CASCADE,
    data_inicio_semana DATE NOT NULL,
    enviado_por UUID REFERENCES usuarios(id),
    data_envio TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    total_enviadas_no_bloco INTEGER NOT NULL DEFAULT 0,
    total_pendentes_no_bloco INTEGER NOT NULL DEFAULT 0,
    observacao TEXT,
    CONSTRAINT uk_envio_coordenacao_semana UNIQUE (coordenacao_id, data_inicio_semana)
);

CREATE INDEX IF NOT EXISTS idx_usuarios_coordenacao ON usuarios (coordenacao_id);
CREATE INDEX IF NOT EXISTS idx_envios_coordenacao_semana ON envios_coordenacao (data_inicio_semana, coordenacao_id);

-- 5. Colunas de controle do fluxo intermediário (Supervisor -> Coordenador) em rotinas_semanais
ALTER TABLE rotinas_semanais
    ADD COLUMN IF NOT EXISTS data_envio_coordenacao TIMESTAMP,
    ADD COLUMN IF NOT EXISTS prazo_interno_limite TIMESTAMP,
    ADD COLUMN IF NOT EXISTS atraso_prazo_interno BOOLEAN NOT NULL DEFAULT FALSE;

-- Atualiza CHECK constraint de rotinas_semanais.status para incluir ENVIADO_COORDENACAO
DO $$
DECLARE
    con_name TEXT;
BEGIN
    SELECT c.conname INTO con_name
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    WHERE t.relname = 'rotinas_semanais'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%RASCUNHO%';

    IF con_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE rotinas_semanais DROP CONSTRAINT %I', con_name);
    END IF;
END $$;

ALTER TABLE rotinas_semanais
    ADD CONSTRAINT chk_rotinas_status CHECK (
        status IN (
            'RASCUNHO',
            'ENVIADO_COORDENACAO',
            'ENTREGUE_NO_PRAZO',
            'AGUARDANDO_LIBERACAO',
            'LIBERADO_ATRASO',
            'ENTREGUE_FORA_DO_PRAZO'
        )
    );

-- Atualiza CHECK constraint de notificacoes.tipo para incluir eventos de coordenação e bloco
DO $$
DECLARE
    con_name TEXT;
BEGIN
    SELECT c.conname INTO con_name
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    WHERE t.relname = 'notificacoes'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%tipo%';

    IF con_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE notificacoes DROP CONSTRAINT %I', con_name);
    END IF;
END $$;

ALTER TABLE notificacoes
    ADD CONSTRAINT chk_notificacoes_tipo CHECK (
        tipo IN (
            'ROTINA_ENVIADA',
            'ROTINA_ENVIADA_COORDENACAO',
            'BLOCO_COORDENACAO_ENVIADO',
            'SOLICITACAO_REABERTURA',
            'REABERTURA_LIBERADA',
            'SOLICITACAO_EDICAO',
            'EDICAO_APROVADA',
            'EDICAO_RECUSADA',
            'ROTINA_EDITADA'
        )
    );
