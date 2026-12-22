-- NeuraWave: no Essencial posta só no Instagram (1 conta); o TikTok fica no Core.
-- Troca só a frase antiga da lista de recursos: se alguém já editou o texto pelo painel, nada muda.
UPDATE plans SET recursos = (
  SELECT jsonb_agg(CASE WHEN r = '1 canal no NeuraBot e 30 posts/mês'
                        THEN '1 canal no NeuraBot e 30 posts/mês no Instagram' ELSE r END ORDER BY i)
  FROM jsonb_array_elements_text(recursos) WITH ORDINALITY AS x(r, i)), updated_at = now()
WHERE slug = 'essencial' AND recursos ? '1 canal no NeuraBot e 30 posts/mês';

UPDATE plans SET recursos = (
  SELECT jsonb_agg(CASE WHEN r = '4 canais no NeuraBot e 200 posts/mês'
                        THEN '4 canais no NeuraBot e 200 posts/mês no Instagram e TikTok' ELSE r END ORDER BY i)
  FROM jsonb_array_elements_text(recursos) WITH ORDINALITY AS x(r, i)), updated_at = now()
WHERE slug = 'core' AND recursos ? '4 canais no NeuraBot e 200 posts/mês';
