-- ═══════════════════════════════════════════════════════════
--  NeuraField — schema inicial (PostgreSQL / Neon)
--  Valores em dinheiro são sempre guardados em CENTAVOS (integer).
-- ═══════════════════════════════════════════════════════════

-- ─── Usuários ───────────────────────────────────────────────
CREATE TABLE users (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome               varchar(80)  NOT NULL,
  email              varchar(254) NOT NULL,            -- sempre em minúsculas
  senha_hash         text         NOT NULL,
  foto_url           text,
  role               varchar(20)  NOT NULL DEFAULT 'user'
                       CHECK (role IN ('user', 'moderator', 'admin')),
  ativo              boolean      NOT NULL DEFAULT true,
  email_verificado   boolean      NOT NULL DEFAULT false,
  plano              varchar(40)  NOT NULL DEFAULT 'gratuito',   -- slug do plano atual
  plano_expira_em    timestamptz,
  preferencias       jsonb        NOT NULL DEFAULT '{}'::jsonb,
  two_factor_ativo   boolean      NOT NULL DEFAULT false,
  two_factor_secret  text,
  ultimo_login_em    timestamptz,
  created_at         timestamptz  NOT NULL DEFAULT now(),
  updated_at         timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT users_email_minusculo CHECK (email = lower(email))
);
CREATE UNIQUE INDEX users_email_key ON users (email);

-- ─── Recuperação de senha ───────────────────────────────────
CREATE TABLE password_resets (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,                    -- sha256 do token enviado por e-mail
  expira_em   timestamptz NOT NULL,
  usado_em    timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ─── Catálogo: planos ───────────────────────────────────────
CREATE TABLE plans (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                   varchar(40)  NOT NULL UNIQUE,
  nome                   varchar(80)  NOT NULL,
  descricao              text,
  preco_mensal_centavos  integer      NOT NULL CHECK (preco_mensal_centavos >= 0),
  preco_anual_centavos   integer      NOT NULL CHECK (preco_anual_centavos >= 0),
  recursos               jsonb        NOT NULL DEFAULT '[]'::jsonb,
  destaque               boolean      NOT NULL DEFAULT false,
  ordem                  integer      NOT NULL DEFAULT 0,
  ativo                  boolean      NOT NULL DEFAULT true,
  created_at             timestamptz  NOT NULL DEFAULT now(),
  updated_at             timestamptz  NOT NULL DEFAULT now()
);

-- ─── Catálogo: produtos (NeuraPlace) e pacotes avulsos ──────
CREATE TABLE products (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             varchar(60)  NOT NULL UNIQUE,
  nome             varchar(120) NOT NULL,
  descricao        text,
  categoria        varchar(20)  NOT NULL
                     CHECK (categoria IN ('software', 'servico', 'pacote', 'integracao')),
  preco_centavos   integer      NOT NULL CHECK (preco_centavos >= 0),
  recorrencia      varchar(10)  NOT NULL DEFAULT 'mensal'
                     CHECK (recorrencia IN ('mensal', 'anual', 'unico')),
  destaque         boolean      NOT NULL DEFAULT false,
  ativo            boolean      NOT NULL DEFAULT true,
  created_at       timestamptz  NOT NULL DEFAULT now(),
  updated_at       timestamptz  NOT NULL DEFAULT now()
);

-- ─── Pedidos ────────────────────────────────────────────────
CREATE TABLE orders (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status             varchar(20) NOT NULL DEFAULT 'pendente'
                       CHECK (status IN ('pendente', 'pago', 'em_analise', 'recusado', 'cancelado', 'reembolsado')),
  total_centavos     integer NOT NULL CHECK (total_centavos >= 0),
  moeda              char(3) NOT NULL DEFAULT 'BRL',
  gateway            varchar(20) NOT NULL DEFAULT 'mercadopago',
  gateway_preference_id  text,                       -- id da preferência do Checkout Pro
  gateway_payment_id     text,                       -- id do pagamento aprovado
  gateway_status         text,                       -- status bruto devolvido pelo gateway
  checkout_url       text,
  pago_em            timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_user_idx ON orders (user_id, created_at DESC);

CREATE TABLE order_items (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id              uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  tipo                  varchar(10) NOT NULL CHECK (tipo IN ('plano', 'produto')),
  plan_id               uuid REFERENCES plans(id),
  product_id            uuid REFERENCES products(id),
  ciclo                 varchar(10) CHECK (ciclo IN ('mensal', 'anual', 'unico')),
  descricao             varchar(200) NOT NULL,
  quantidade            integer NOT NULL DEFAULT 1 CHECK (quantidade > 0),
  preco_unit_centavos   integer NOT NULL CHECK (preco_unit_centavos >= 0),
  CONSTRAINT order_items_alvo CHECK (
    (tipo = 'plano'   AND plan_id    IS NOT NULL AND product_id IS NULL) OR
    (tipo = 'produto' AND product_id IS NOT NULL AND plan_id    IS NULL)
  )
);
CREATE INDEX order_items_order_idx ON order_items (order_id);

-- ─── Produtos liberados para o usuário (libera o NeuraManager) ─
CREATE TABLE user_products (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id  uuid NOT NULL REFERENCES products(id),
  order_id    uuid REFERENCES orders(id),
  status      varchar(20) NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'suspenso', 'cancelado')),
  expira_em   timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

-- ─── Eventos recebidos do gateway (auditoria + idempotência) ─
CREATE TABLE payment_events (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gateway       varchar(20) NOT NULL,
  evento_id     text NOT NULL,                       -- x-request-id / id da notificação
  tipo          text,
  recurso_id    text,                                -- id do pagamento no gateway
  payload       jsonb NOT NULL,
  processado_em timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gateway, evento_id)
);

-- ─── API Keys (só o hash é guardado) ────────────────────────
CREATE TABLE api_keys (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nome         varchar(80) NOT NULL,
  prefixo      varchar(16) NOT NULL,
  final        varchar(8)  NOT NULL,
  hash         text NOT NULL UNIQUE,
  dominios     text[] NOT NULL DEFAULT '{}',
  permissoes   text[] NOT NULL DEFAULT '{read}',
  ultimo_uso   timestamptz,
  revogada_em  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX api_keys_user_idx ON api_keys (user_id);

-- ─── updated_at automático ──────────────────────────────────
CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated_at    BEFORE UPDATE ON users    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER plans_updated_at    BEFORE UPDATE ON plans    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER orders_updated_at   BEFORE UPDATE ON orders   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
