-- O Core prometia "suporte prioritário", mas os chamados sempre foram atendidos por ordem de chegada.
-- Troca só a frase antiga da lista de recursos: se alguém já editou o texto pelo painel, nada muda.
UPDATE plans SET recursos = (
  SELECT jsonb_agg(CASE WHEN r = 'Backups por 30 dias e suporte prioritário' THEN 'Backups por 30 dias' ELSE r END ORDER BY i)
  FROM jsonb_array_elements_text(recursos) WITH ORDINALITY AS x(r, i)), updated_at = now()
WHERE slug = 'core' AND recursos ? 'Backups por 30 dias e suporte prioritário';
