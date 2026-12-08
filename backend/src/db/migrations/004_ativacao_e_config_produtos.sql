-- ═══════════════════════════════════════════════════════════
--  Conta gerenciada e configuração de cada produto.
--
--  NeuraBot e NeuraWave: na compra o cliente informa o @ e o e-mail da conta que o produto vai
--  gerenciar (sem chave de API). Isso fica no item do pedido e, quando o pagamento é aprovado,
--  é copiado para product_settings, que o NeuraManager lê.
--
--  product_settings também guarda a personalização, as notificações e a acessibilidade
--  de cada produto (aba "Personalizar" no NeuraManager).
-- ═══════════════════════════════════════════════════════════

ALTER TABLE order_items ADD COLUMN ativacao jsonb;

CREATE TABLE product_settings (
  user_id     uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  produto     varchar(60) NOT NULL,                     -- slug do produto (neurabot, neurasheet, ...)
  ativacao    jsonb,                                    -- { usuario, email, redes[] }
  config      jsonb       NOT NULL DEFAULT '{}'::jsonb, -- { notificacoes, personalizacao, acessibilidade }
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, produto)
);
CREATE TRIGGER product_settings_updated_at BEFORE UPDATE ON product_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Os produtos de exemplo saem do catálogo: o NeuraPlace passa a mostrar os produtos da NeuraFlow.
-- (Exclusão lógica: pedidos antigos continuam apontando para eles.)
UPDATE products SET ativo = false
 WHERE slug IN ('produto-01', 'produto-02', 'produto-03', 'produto-04',
                'produto-05', 'produto-06', 'produto-07', 'produto-08');
