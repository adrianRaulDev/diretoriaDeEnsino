ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS divisao VARCHAR(80);
ALTER TABLE solicitacoes_acesso ADD COLUMN IF NOT EXISTS divisao_solicitada VARCHAR(80);
