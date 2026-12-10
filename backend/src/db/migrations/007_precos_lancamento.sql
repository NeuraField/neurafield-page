-- Preços de lançamento (dezembro de 2026): Essencial R$ 69,90 e Core R$ 149,90 por mês.
-- O anual tem 17% de desconto fixo sobre 12 mensalidades (DESCONTO_ANUAL): o preço anual passa a ser
-- calculado pela API a partir do mensal, também quando o administrador muda o preço pelo site.
--   Essencial: 69,90 × 12 × 0,83 = R$ 696,20/ano      Core: 149,90 × 12 × 0,83 = R$ 1.493,00/ano
-- O desconto de 20% na primeira compra (DESCONTO_PRIMEIRA_COMPRA) continua valendo por cima.

UPDATE plans SET preco_mensal_centavos = 6990,  preco_anual_centavos = 69620,  updated_at = now() WHERE slug = 'essencial';
UPDATE plans SET preco_mensal_centavos = 14990, preco_anual_centavos = 149300, updated_at = now() WHERE slug = 'core';
