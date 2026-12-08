-- ═══════════════════════════════════════════════════════════
--  Produtos da NeuraFlow no catálogo (NeuraPlace).
--  ⚠ PREÇOS DE EXEMPLO (em centavos): ajuste pelo menu ⋯ do card no site, como administrador.
--  O slug não muda: é ele que libera o produto no NeuraManager e na neura-api.
-- ═══════════════════════════════════════════════════════════

INSERT INTO products (slug, nome, descricao, categoria, preco_centavos, recorrencia, destaque) VALUES
('neurabot',   'NeuraBot',   'Atendente com IA no WhatsApp e no Telegram: responde clientes 24 h e chama você quando precisa.', 'software', 9990, 'mensal', true),
('neurasheet', 'NeuraSheet', 'Envie sua planilha e receba análise, dados organizados e um relatório pronto em Excel.',          'software', 4990, 'mensal', true),
('neurawave',  'NeuraWave',  'Posts prontos para Instagram e TikTok, com legenda, hashtags e agendamento automático.',           'software', 6990, 'mensal', true)
ON CONFLICT (slug) DO NOTHING;
