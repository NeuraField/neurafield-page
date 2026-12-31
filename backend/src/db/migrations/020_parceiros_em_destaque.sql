-- Parceiros em destaque no NeuraPartners: o que aparece no site é escrito à parte do pedido (que tem dados de contato).
ALTER TABLE parcerias
  ADD COLUMN destaque_nome  varchar(80),
  ADD COLUMN destaque_frase varchar(160),
  ADD COLUMN destaque_site  varchar(300),
  ADD COLUMN destaque_logo  text,
  ADD COLUMN autorizada_em  timestamptz,
  ADD COLUMN no_ar          boolean NOT NULL DEFAULT false,
  -- Só vai para o site parceria aprovada, com nome, frase e a autorização da empresa
  ADD CONSTRAINT parcerias_no_ar_ok CHECK (NOT no_ar OR (status = 'aprovada' AND autorizada_em IS NOT NULL
    AND destaque_nome IS NOT NULL AND destaque_frase IS NOT NULL));
