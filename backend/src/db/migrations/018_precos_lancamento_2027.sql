-- Preços de lançamento, enquanto o WhatsApp e a postagem automática não são liberados pelas redes.
-- Vale para compras novas: quem já assina continua pagando o valor que o Mercado Pago tem na assinatura.
-- O anual são 12 mensalidades com 17% de desconto: Essencial R$ 596,60 e Core R$ 1.194,20.

UPDATE plans SET preco_mensal_centavos = 5990,  preco_anual_centavos = 59660,  updated_at = now() WHERE slug = 'essencial';
UPDATE plans SET preco_mensal_centavos = 11990, preco_anual_centavos = 119420, updated_at = now() WHERE slug = 'core';
UPDATE products SET preco_centavos = 4990 WHERE slug = 'neurabot';
UPDATE products SET preco_centavos = 2490 WHERE slug = 'neurawave';
UPDATE products SET preco_centavos = 1990 WHERE slug = 'neurasheet';
