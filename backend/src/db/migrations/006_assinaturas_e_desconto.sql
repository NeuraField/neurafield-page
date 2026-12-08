-- Assinaturas (cobrança automática no cartão pelo Mercado Pago) e desconto na primeira compra.
--
-- Produtos mensais e planos viram assinatura: o cliente paga uma vez no site e o Mercado Pago passa a cobrar
-- o mesmo cartão a cada ciclo. Cada cobrança aprovada vira um pedido pago (renovação) que estende o acesso.

CREATE TABLE subscriptions (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                 uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  pedido_inicial_id       uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  gateway_preapproval_id  text UNIQUE,                 -- id da assinatura (preapproval) no Mercado Pago
  status                  varchar(20) NOT NULL DEFAULT 'pendente'
                            CHECK (status IN ('pendente', 'ativa', 'pausada', 'cancelada')),
  ciclo                   varchar(10) NOT NULL CHECK (ciclo IN ('mensal', 'anual')),
  descricao               text NOT NULL,
  valor_centavos          integer NOT NULL CHECK (valor_centavos > 0),   -- valor cheio de cada renovação
  proxima_cobranca        timestamptz,
  cancelada_em            timestamptz,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX subscriptions_user_idx ON subscriptions (user_id, created_at DESC);

ALTER TABLE orders ADD COLUMN subtotal_centavos integer;
ALTER TABLE orders ADD COLUMN desconto_centavos integer NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN subscription_id uuid REFERENCES subscriptions(id) ON DELETE SET NULL;
UPDATE orders SET subtotal_centavos = total_centavos WHERE subtotal_centavos IS NULL;

-- Um pagamento do Mercado Pago pertence a um só pedido: o mesmo aviso repetido nunca cria renovação em dobro
CREATE UNIQUE INDEX orders_gateway_payment_uniq ON orders (gateway_payment_id) WHERE gateway_payment_id IS NOT NULL;
