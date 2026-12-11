-- 1. Anexo PDF na justificativa de atraso + controle de edição pós-envio em rotinas_semanais
ALTER TABLE rotinas_semanais
    ADD COLUMN IF NOT EXISTS justificativa_pdf_nome VARCHAR(255),
    ADD COLUMN IF NOT EXISTS justificativa_pdf_tamanho BIGINT,
    ADD COLUMN IF NOT EXISTS justificativa_pdf_dados BYTEA,
    ADD COLUMN IF NOT EXISTS editada BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS versao_atual INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS ultima_edicao_em TIMESTAMP,
    ADD COLUMN IF NOT EXISTS status_edicao VARCHAR(30) NOT NULL DEFAULT 'NENHUMA',
    ADD COLUMN IF NOT EXISTS motivo_solicitacao_edicao TEXT,
    ADD COLUMN IF NOT EXISTS motivo_recusa_edicao TEXT,
    ADD COLUMN IF NOT EXISTS edicao_analisada_por UUID REFERENCES usuarios(id),
    ADD COLUMN IF NOT EXISTS edicao_analisada_em TIMESTAMP;

ALTER TABLE rotinas_semanais
    DROP CONSTRAINT IF EXISTS chk_rotinas_status_edicao;

ALTER TABLE rotinas_semanais
    ADD CONSTRAINT chk_rotinas_status_edicao CHECK (
        status_edicao IN ('NENHUMA', 'AGUARDANDO_APROVACAO', 'LIBERADA', 'RECUSADA')
    );

-- 2. Tabela de versões antigas e registro de alterações das rotinas editadas
CREATE TABLE IF NOT EXISTS rotina_versoes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rotina_id UUID NOT NULL REFERENCES rotinas_semanais(id) ON DELETE CASCADE,
    numero_versao INTEGER NOT NULL,
    status_no_momento VARCHAR(30) NOT NULL,
    motivo_edicao TEXT,
    alterado_por_nome VARCHAR(150),
    aprovado_por_nome VARCHAR(150),
    itens_json TEXT NOT NULL,
    alteracoes_json TEXT NOT NULL,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_rotina_versao UNIQUE (rotina_id, numero_versao)
);

CREATE INDEX IF NOT EXISTS idx_rotina_versoes_rotina
    ON rotina_versoes (rotina_id, numero_versao DESC);

-- 3. Atualiza CHECK constraint de notificacoes.tipo para suportar os eventos de edição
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
            'SOLICITACAO_REABERTURA',
            'REABERTURA_LIBERADA',
            'SOLICITACAO_EDICAO',
            'EDICAO_APROVADA',
            'EDICAO_RECUSADA',
            'ROTINA_EDITADA'
        )
    );
