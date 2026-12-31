-- Comissão de quem indica (?de=codigo): parceiro recebe de 10% a 50% e colaborador de 10% a 30% da primeira compra de
-- cada cliente que trouxe. As regras ficam em src/services/indicacoes.service.js e as faixas em src/config/cargos.js.
ALTER TABLE users
  ADD COLUMN codigo_indicacao varchar(30),
  ADD COLUMN indica_desde     timestamptz,                                       -- criou o link e aceitou as regras
  ADD COLUMN comissao_pct     smallint CHECK (comissao_pct BETWEEN 10 AND 50);   -- nulo = o mínimo da faixa
CREATE UNIQUE INDEX users_codigo_indicacao_key ON users (codigo_indicacao) WHERE codigo_indicacao IS NOT NULL;

-- Uma linha por venda. A situação (aguardando, a pagar, cancelada...) não é gravada: sai do pedido, então nunca fica
-- diferente do que aconteceu com o dinheiro do cliente.
CREATE TABLE comissoes (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid        NOT NULL REFERENCES users(id),            -- quem indicou
  order_id       uuid        NOT NULL UNIQUE REFERENCES orders(id),
  percentual     smallint    NOT NULL CHECK (percentual BETWEEN 10 AND 50),
  base_centavos  integer     NOT NULL CHECK (base_centavos > 0),       -- o que o cliente pagou
  valor_centavos integer     NOT NULL CHECK (valor_centavos BETWEEN 0 AND base_centavos),
  libera_em      timestamptz NOT NULL,                                 -- fim do prazo que o cliente tem para desistir
  paga_em        timestamptz,
  paga_por       uuid        REFERENCES users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX comissoes_user_idx ON comissoes (user_id, created_at DESC);
