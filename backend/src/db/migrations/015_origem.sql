-- Link de indicação (neurafield.com.br/?de=ana): quem trouxe o cliente. Serve para pagar comissão e o mês grátis.
ALTER TABLE users ADD COLUMN origem varchar(30);
CREATE INDEX users_origem_idx ON users (origem) WHERE origem IS NOT NULL;
