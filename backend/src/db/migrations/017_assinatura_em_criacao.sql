-- Marca de que o site está criando a assinatura no Mercado Pago agora. Se ele não responder, a marca fica: a assinatura
-- pode ter nascido mesmo assim, então ninguém cria outra antes de procurar (senão o cliente pagaria as duas).
ALTER TABLE subscriptions ADD COLUMN criando_em timestamptz;
