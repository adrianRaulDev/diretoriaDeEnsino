-- 1. Controle de alerta para troca da senha padrão (12345678)
ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS precisa_trocar_senha BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS ocultar_alerta_troca_senha BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Solicitações de recuperação de senha (aprovadas/recusadas pelo ADMIN)
CREATE TABLE IF NOT EXISTS solicitacoes_recuperacao_senha (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    observacao TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE'
        CHECK (status IN ('PENDENTE', 'APROVADA', 'RECUSADA')),
    motivo_recusa TEXT,
    analisado_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    analisado_em TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rec_senha_status
    ON solicitacoes_recuperacao_senha (status, criado_em DESC);

-- 3. Vincula notificações às solicitações de recuperação de senha
ALTER TABLE notificacoes
    ADD COLUMN IF NOT EXISTS recuperacao_senha_id UUID
        REFERENCES solicitacoes_recuperacao_senha(id) ON DELETE CASCADE;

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
            'ROTINA_EDITADA',
            'SOLICITACAO_RECUPERACAO_SENHA'
        )
    );

-- 4. Remove tabelas obsoletas de SMTP e auto-cadastro público
DROP TABLE IF EXISTS configuracoes_email;
DROP TABLE IF EXISTS solicitacoes_acesso;
