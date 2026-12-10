-- Confirmação de e-mail: um link com token (só o sha256 fica guardado) que vale 24 horas.
-- O token guarda o e-mail para o qual foi enviado: se a pessoa trocar de e-mail, o link antigo não confirma o novo.
CREATE TABLE email_verificacoes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email       varchar(254) NOT NULL,
  token_hash  text NOT NULL UNIQUE,
  expira_em   timestamptz NOT NULL,
  usado_em    timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX email_verificacoes_user ON email_verificacoes (user_id, created_at DESC);

-- Aceite dos Termos de Uso e da Política de Privacidade no cadastro (data e versão aceitas).
ALTER TABLE users ADD COLUMN termos_aceitos_em timestamptz;
ALTER TABLE users ADD COLUMN termos_versao varchar(20);
