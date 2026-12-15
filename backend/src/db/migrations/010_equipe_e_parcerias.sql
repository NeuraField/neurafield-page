-- Equipe da NF: cargo de cada membro (nulo = cliente comum). O "dono" não fica aqui: vem de ADMIN_EMAILS.
-- Quem tem cargo usa os produtos de graça; cada cargo libera uma parte do painel da NF (ver src/config/cargos.js).
ALTER TABLE users ADD COLUMN cargo varchar(20)
  CHECK (cargo IN ('admin', 'financeiro', 'suporte', 'conteudo', 'membro'));
-- Quem já era administrador pelo papel antigo vira "admin" da equipe
UPDATE users SET cargo = 'admin' WHERE role = 'admin';

-- Pedidos de parceria do formulário do NeuraPartners (só empresas).
CREATE TABLE parcerias (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome         varchar(80)  NOT NULL,
  empresa      varchar(120) NOT NULL,
  porte        varchar(10)  NOT NULL CHECK (porte IN ('mei', 'micro', 'pequena', 'media', 'grande')),
  sobre        text NOT NULL,
  motivo       text NOT NULL,
  oferece      text NOT NULL,
  recebe       text NOT NULL,
  email        varchar(254) NOT NULL,
  telefone     varchar(30)  NOT NULL,
  rede_social  varchar(300),
  mais_sobre   text,
  status       varchar(12)  NOT NULL DEFAULT 'nova'
               CHECK (status IN ('nova', 'conversando', 'aprovada', 'recusada')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX parcerias_status_idx ON parcerias (status, created_at DESC);
CREATE TRIGGER parcerias_updated_at BEFORE UPDATE ON parcerias
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
