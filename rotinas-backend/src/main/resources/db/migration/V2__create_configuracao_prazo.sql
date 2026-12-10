CREATE TABLE configuracoes_prazo (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    dia_offset INTEGER NOT NULL DEFAULT 0, -- Ex: -3 = Sexta anterior, 0 = Segunda da semana, 4 = Sexta da semana
    hora_limite TIME NOT NULL DEFAULT '12:00:00',
    atualizado_por UUID REFERENCES usuarios(id),
    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO configuracoes_prazo (id, dia_offset, hora_limite)
VALUES (1, 0, '12:00:00');
