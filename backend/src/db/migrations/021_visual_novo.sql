-- Visual novo: a cor de ação de fábrica deixa de ser o violeta e passa a ser o anil (frontend/src/styles/tokens.css).
-- Quem tem salva uma cor que já foi a de fábrica estava só no padrão da época: volta a seguir o padrão. As outras cores ficam.
UPDATE users SET preferencias = preferencias - 'accent' WHERE preferencias->>'accent' IN ('#8b5cf6', '#7ab8e0', '#38bdf8');

-- Listas dos planos: só o que já funciona. A publicação automática e o aprendizado com os resultados dependem da Meta e do TikTok.
-- Troca só as frases antigas: se alguém já editou o texto pelo painel, nada muda.
UPDATE plans SET descricao = 'Os três produtos com limites para começar.', updated_at = now()
WHERE descricao = 'Os três produtos da NeuraFlow com limites para começar.';

UPDATE plans SET recursos = (
  SELECT jsonb_agg(CASE r
    WHEN '1 canal no NeuraBot e 30 posts/mês no Instagram' THEN '1 canal no NeuraBot e 30 posts por mês para o Instagram'
    WHEN '4 canais no NeuraBot e 200 posts/mês no Instagram e TikTok' THEN '4 canais no NeuraBot e 200 posts por mês para Instagram e TikTok'
    WHEN 'NeuraWave aprende com os resultados' THEN 'NeuraWave aprende com os resultados (em breve)'
    ELSE r END ORDER BY i)
  FROM jsonb_array_elements_text(recursos) WITH ORDINALITY AS x(r, i)), updated_at = now()
WHERE slug IN ('essencial', 'core') AND jsonb_array_length(recursos) > 0;

-- Core: a frase diz o que muda para o cliente, sem "automações", que o plano não tem.
UPDATE plans SET descricao = 'Limites maiores, e o que um produto aprende sobre o seu negócio os outros também usam.', updated_at = now()
WHERE slug = 'core' AND descricao = 'Mais limite, memória integrada entre as IAs e automações.';
