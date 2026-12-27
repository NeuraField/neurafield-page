-- Pagamentos: fim dos pacotes que não entregavam nada, cancelamento confirmado no Mercado Pago, avisos por e-mail
-- sem repetição e benefícios de uma vez só (teste grátis e desconto da primeira compra).

-- Os três pacotes avulsos eram cobrados, mas nada no sistema os lia. Saem da vitrine; os pedidos antigos ficam.
UPDATE products SET ativo = false
 WHERE slug IN ('pacote-creditos-api', 'pacote-armazenamento', 'pacote-suporte');

-- O site já diz onde o NeuraBot atende hoje; o catálogo ainda prometia o WhatsApp. Texto editado pelo painel não muda.
UPDATE products SET descricao = 'Atendente com IA no seu site e no Telegram: responde clientes 24 h e chama você quando precisa.', updated_at = now()
 WHERE slug = 'neurabot' AND descricao = 'Atendente com IA no WhatsApp e no Telegram: responde clientes 24 h e chama você quando precisa.';
-- A NeuraWave sozinha funciona no nível Essencial (só Instagram), e publicar sozinha ainda depende das redes.
UPDATE products SET descricao = 'Ideias, legendas e hashtags prontas para o seu Instagram, num calendário de posts. No plano Core, também para o TikTok.', updated_at = now()
 WHERE slug = 'neurawave' AND descricao = 'Posts prontos para Instagram e TikTok, com legenda, hashtags e agendamento automático.';

-- "cancelada" aqui e "cancelada no Mercado Pago" são coisas diferentes: se a chamada falhar, gateway_cancelada_em
-- continua vazio e a conferência diária tenta de novo, até o cartão do cliente estar livre de verdade.
ALTER TABLE subscriptions ADD COLUMN gateway_cancelada_em timestamptz;
ALTER TABLE subscriptions ADD COLUMN conferida_em timestamptz;   -- última vez que conferimos esta assinatura lá
-- Até aqui, só marcávamos "cancelada" depois de o Mercado Pago confirmar
UPDATE subscriptions SET gateway_cancelada_em = COALESCE(cancelada_em, now()) WHERE status = 'cancelada';
-- Compra devolvida cuja assinatura continuou viva: para de cobrar (a conferência diária cancela no Mercado Pago)
UPDATE subscriptions s SET status = 'cancelada', cancelada_em = now(), updated_at = now()
  FROM orders o WHERE o.id = s.pedido_inicial_id AND o.status = 'reembolsado' AND s.status <> 'cancelada';

-- Um e-mail por fato (compra aprovada, cartão recusado, renovação chegando...). O Mercado Pago repete os avisos;
-- a chave guarda só o tipo e o código do pedido ou da assinatura, nunca o e-mail nem o nome.
CREATE TABLE avisos_enviados (
  chave      text PRIMARY KEY,
  criado_em  timestamptz NOT NULL DEFAULT now()
);

-- Teste grátis e desconto da primeira compra valem uma vez por pessoa, mesmo que ela exclua a conta e volte.
-- LGPD: não guardamos o e-mail. `hash` é um HMAC-SHA256 do e-mail com um segredo que só existe no servidor
-- (CHAVE_CIFRA): sem o segredo não dá para voltar ao e-mail nem testar se alguém está na lista. Fica depois da
-- exclusão da conta por legítimo interesse (evitar fraude), só para esta conferência, e é apagado em 2 anos.
CREATE TABLE beneficios_usados (
  hash      text        NOT NULL,
  tipo      varchar(10) NOT NULL CHECK (tipo IN ('teste', 'desconto')),
  usado_em  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (hash, tipo)
);
