-- Avisos para o cliente (o sino do site), limite de tentativas por conta e contadores do dia.

-- O id vem da neura-api: o mesmo aviso mandado duas vezes não aparece duas vezes.
CREATE TABLE notificacoes (
  id          varchar(64) PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tipo        varchar(20)  NOT NULL,
  titulo      varchar(120) NOT NULL,
  texto       varchar(600) NOT NULL,
  link        varchar(200),
  lida_em     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notificacoes_user_idx ON notificacoes (user_id, created_at DESC);

-- Senhas e códigos errados dos últimos minutos. A chave é um resumo (sha256): não guarda o e-mail digitado.
CREATE TABLE tentativas_acesso (
  id          bigserial PRIMARY KEY,
  chave       varchar(80) NOT NULL,
  ip          varchar(64),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tentativas_acesso_idx ON tentativas_acesso (chave, created_at DESC);

-- Quantas vezes algo aconteceu no dia (tarefa que só roda uma vez, respostas de IA do suporte).
CREATE TABLE contadores_diarios (
  nome   varchar(80) NOT NULL,
  dia    date        NOT NULL,
  total  integer     NOT NULL DEFAULT 0,
  PRIMARY KEY (nome, dia)
);

-- "Seu teste está acabando" sai uma vez só por conta
ALTER TABLE users ADD COLUMN aviso_teste_em timestamptz;

-- Backup feito com os produtos fora do ar: fica marcado, para ninguém achar que está completo
ALTER TABLE user_backups ADD COLUMN parcial boolean NOT NULL DEFAULT false;
UPDATE user_backups SET parcial = true WHERE dados->'neuraflow'->>'erro' IS NOT NULL;
