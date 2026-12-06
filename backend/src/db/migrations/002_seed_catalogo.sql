-- ═══════════════════════════════════════════════════════════
--  Catálogo inicial.
--  ⚠ PREÇOS DE EXEMPLO (em centavos) — ajuste antes de vender de verdade:
--     UPDATE plans SET preco_mensal_centavos = 4990 WHERE slug = 'essencial';
-- ═══════════════════════════════════════════════════════════

INSERT INTO plans (slug, nome, descricao, preco_mensal_centavos, preco_anual_centavos, recursos, destaque, ordem) VALUES
('essencial', 'Essencial', 'Para começar a explorar a plataforma', 2990, 29900,
  '["Acesso ao NeuraHub e NeuraPlace", "1 produto ativo", "Suporte por e-mail", "Verificação em duas etapas"]', false, 1),
('profissional', 'Profissional', 'Para quem usa a NeuraField todos os dias', 7990, 79900,
  '["Tudo do Essencial", "Até 5 produtos ativos", "API Keys e plugins", "Suporte prioritário"]', true, 2),
('empresarial', 'Empresarial', 'Para equipes e operações maiores', 19990, 199900,
  '["Tudo do Profissional", "Produtos ilimitados", "Gestão de colaboradores", "Atendimento dedicado"]', false, 3);

INSERT INTO products (slug, nome, descricao, categoria, preco_centavos, recorrencia, destaque) VALUES
('produto-01', 'Produto 01', 'Descrição curta do produto em até duas linhas, destacando o principal benefício.', 'software',   4990, 'mensal', true),
('produto-02', 'Produto 02', 'Descrição curta do produto em até duas linhas, destacando o principal benefício.', 'servico',    9990, 'mensal', false),
('produto-03', 'Produto 03', 'Descrição curta do produto em até duas linhas, destacando o principal benefício.', 'software',   2990, 'mensal', false),
('produto-04', 'Produto 04', 'Descrição curta do produto em até duas linhas, destacando o principal benefício.', 'pacote',    14990, 'mensal', false),
('produto-05', 'Produto 05', 'Descrição curta do produto em até duas linhas, destacando o principal benefício.', 'integracao', 3990, 'mensal', false),
('produto-06', 'Produto 06', 'Descrição curta do produto em até duas linhas, destacando o principal benefício.', 'software',   5990, 'mensal', false),
('produto-07', 'Produto 07', 'Descrição curta do produto em até duas linhas, destacando o principal benefício.', 'servico',   12990, 'mensal', false),
('produto-08', 'Produto 08', 'Descrição curta do produto em até duas linhas, destacando o principal benefício.', 'integracao', 4490, 'mensal', false),
-- Pacotes avulsos (aparecem na página de Planos)
('pacote-creditos-api',   'Pacote de créditos de API', 'Chamadas extras de API para integrações com mais volume.', 'pacote', 1990, 'unico', false),
('pacote-armazenamento',  'Pacote de armazenamento',   'Mais espaço para arquivos e dados dos seus produtos.',     'pacote', 1490, 'unico', false),
('pacote-suporte',        'Pacote de suporte',         'Horas de atendimento técnico com a equipe NeuraField.',    'pacote', 9990, 'unico', false);
