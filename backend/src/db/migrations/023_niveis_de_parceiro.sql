-- Nível do parceiro (1 Parceiro, 2 Pleno, 3 Sênior). É uma cópia do que sai das vendas, para liberar os produtos sem refazer
-- a conta a cada acesso. Quem calcula é indicacoes.service (atualizarNiveis); os níveis ficam em src/config/cargos.js.
ALTER TABLE users ADD COLUMN parceiro_nivel smallint NOT NULL DEFAULT 1 CHECK (parceiro_nivel BETWEEN 1 AND 3);
