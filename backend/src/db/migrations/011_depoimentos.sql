-- Depoimentos de clientes: um por conta. Só aparecem no site depois que a equipe aprova no painel da NF.
-- Editar um depoimento já aprovado faz ele voltar para "pendente".
CREATE TABLE depoimentos (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  nome_exibido varchar(60)  NOT NULL,
  detalhe      varchar(80),
  nota         smallint     NOT NULL CHECK (nota BETWEEN 1 AND 5),
  texto        varchar(600) NOT NULL,
  status       varchar(10)  NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aprovado', 'recusado')),
  created_at   timestamptz  NOT NULL DEFAULT now(),
  updated_at   timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX depoimentos_status_idx ON depoimentos (status, updated_at DESC);
CREATE TRIGGER depoimentos_updated_at BEFORE UPDATE ON depoimentos
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
