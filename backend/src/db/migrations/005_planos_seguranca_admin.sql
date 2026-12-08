-- ═══════════════════════════════════════════════════════════
--  Planos Essencial e Core, segurança da conta, backups, suporte e painel interno da NF.
--
--  ⚠ PREÇOS: definidos a partir do custo máximo de IA de cada plano (veja neura-api/servicos/planos.py).
--     Ajuste pelo site (menu ⋯ como administrador) ou: UPDATE plans SET preco_mensal_centavos = ... WHERE slug = 'core';
-- ═══════════════════════════════════════════════════════════

-- ─── Planos: Essencial e Core (os dois incluem NeuraBot, NeuraSheet e NeuraWave) ─
UPDATE plans SET
  nome = 'Essencial',
  descricao = 'Os três produtos da NeuraFlow com limites para começar.',
  preco_mensal_centavos = 9990, preco_anual_centavos = 99900, destaque = false, ordem = 1, ativo = true,
  recursos = '["NeuraBot, NeuraSheet e NeuraWave", "2.200 créditos de IA por mês", "Memória de cada produto (30 dias)", "Prompt global e por produto", "15 planilhas e 1 fonte de dados", "1 canal no NeuraBot e 30 posts/mês", "Backups por 7 dias"]'
WHERE slug = 'essencial';

INSERT INTO plans (slug, nome, descricao, preco_mensal_centavos, preco_anual_centavos, recursos, destaque, ordem)
VALUES ('core', 'Core', 'Mais limite, memória integrada entre as IAs e automações.', 29990, 299900,
  '["Tudo do Essencial", "8.000 créditos de IA por mês", "Memória integrada entre as IAs, sem prazo", "Prompts maiores", "200 planilhas, 10 fontes e busca automática", "4 canais no NeuraBot e 200 posts/mês", "NeuraWave aprende com os resultados", "Backups por 30 dias e suporte prioritário"]',
  true, 2)
ON CONFLICT (slug) DO NOTHING;

-- Planos antigos saem da vitrine (quem já tem continua com acesso: a neura-api trata como Core)
UPDATE plans SET ativo = false WHERE slug IN ('profissional', 'empresarial');

-- Produto avulso funciona no nível Essencial só daquele produto: preço menor que o plano completo
UPDATE products SET preco_centavos = 5990 WHERE slug = 'neurabot';
UPDATE products SET preco_centavos = 2990 WHERE slug = 'neurasheet';
UPDATE products SET preco_centavos = 3990 WHERE slug = 'neurawave';

-- ─── Segurança da conta ─────────────────────────────────────
-- Códigos de recuperação (entram no lugar do código do app autenticador). Só o hash é guardado.
CREATE TABLE recovery_codes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash   text NOT NULL,
  usado_em    timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX recovery_codes_user_idx ON recovery_codes (user_id);

-- Passkeys (WebAuthn): entrar com a digital, o rosto ou a chave de segurança, sem senha.
CREATE TABLE passkeys (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  credential_id  text NOT NULL UNIQUE,              -- base64url
  public_key     text NOT NULL,                     -- base64url (COSE)
  contador       bigint NOT NULL DEFAULT 0,
  transportes    text[] NOT NULL DEFAULT '{}',
  nome           varchar(80) NOT NULL DEFAULT 'Passkey',
  ultimo_uso     timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX passkeys_user_idx ON passkeys (user_id);

-- Desafios de uso único (WebAuthn), válidos por 5 minutos
CREATE TABLE auth_challenges (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid REFERENCES users(id) ON DELETE CASCADE,
  tipo        varchar(20) NOT NULL CHECK (tipo IN ('passkey_registro', 'passkey_login')),
  desafio     text NOT NULL,
  expira_em   timestamptz NOT NULL,
  usado_em    timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Registro do que aconteceu na conta (login, 2FA ligado, passkey criada, backup...). Sem senhas nem códigos.
CREATE TABLE security_events (
  id          bigserial PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tipo        varchar(40) NOT NULL,
  ip          varchar(64),
  agente      varchar(200),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX security_events_user_idx ON security_events (user_id, created_at DESC);

-- ─── Backups dos dados do cliente ───────────────────────────
-- Cópia da conta + tudo da NeuraFlow (prompts, memórias, planilhas). O plano diz por quantos dias ficam.
CREATE TABLE user_backups (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  origem      varchar(12) NOT NULL CHECK (origem IN ('manual', 'automatico')),
  dados       jsonb NOT NULL,
  tamanho     integer NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX user_backups_user_idx ON user_backups (user_id, created_at DESC);

-- ─── Suporte da NF (bot primeiro, humano quando precisa) ────
CREATE TABLE support_tickets (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversa_id  varchar(64) NOT NULL UNIQUE,
  user_id      uuid REFERENCES users(id) ON DELETE SET NULL,
  email        varchar(254),
  resumo       text NOT NULL,
  status       varchar(20) NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto', 'respondido', 'fechado')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER support_tickets_updated_at BEFORE UPDATE ON support_tickets
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── Painel interno da NF: despesas ─────────────────────────
CREATE TABLE expenses (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  descricao       varchar(160) NOT NULL,
  categoria       varchar(30)  NOT NULL CHECK (categoria IN ('ia', 'infraestrutura', 'ferramentas', 'marketing', 'pessoas', 'impostos', 'outros')),
  valor_centavos  integer      NOT NULL CHECK (valor_centavos >= 0),
  mes             date         NOT NULL,                      -- dia 1 do mês da despesa
  recorrente      boolean      NOT NULL DEFAULT false,        -- repete todo mês a partir de `mes`
  created_by      uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at      timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX expenses_mes_idx ON expenses (mes);

-- "Sair de todos os dispositivos": o token leva esta versão; aumentar invalida todos os tokens antigos.
ALTER TABLE users ADD COLUMN sessao_versao integer NOT NULL DEFAULT 0;
