-- O botão Ajuda ganhou as abas Sugestões e Reportar: a equipe precisa separar isso das dúvidas.
ALTER TABLE support_tickets ADD COLUMN tipo varchar(20) NOT NULL DEFAULT 'ajuda' CHECK (tipo IN ('ajuda', 'sugestao', 'erro'));
