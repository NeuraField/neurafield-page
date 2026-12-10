-- Teste grátis do Core (TESTE_DIAS, padrão 7): uma vez por conta, só para quem nunca pagou nada.
-- Durante o teste: users.plano = 'teste' e plano_expira_em = fim do teste. A neura-api dá ao plano "teste"
-- os recursos do Core com 25% da cota de IA. Comprar um plano no meio do teste troca o plano na hora.
ALTER TABLE users ADD COLUMN teste_usado_em timestamptz;
