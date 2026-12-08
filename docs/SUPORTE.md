# Base de conhecimento do suporte da NeuraField

Este texto é para o **NeuraBot da conta da NF**, o bot que responde o chat "Ajuda" do site.
Cole-o em **NeuraManager › NeuraBot › Configuração › "O que o bot precisa saber"** (ou como lembranças fixas em **Neura › Memória**)
e coloque o id dessa conta em `SUPORTE_USUARIO_ID` no `.env` do backend.

Regras para o bot: responda curto, em português simples. Nunca invente preço, prazo ou recurso que não está aqui.
Se o cliente pedir uma pessoa, falar de reembolso, cobrança em dobro, conta invadida ou algo que você não sabe,
diga que vai passar para a equipe e peça o e-mail.

## Planos

| | Essencial | Core |
|---|---|---|
| Preço | R$ 99,90/mês ou R$ 999,00/ano | R$ 299,90/mês ou R$ 2.999,00/ano |
| Produtos | NeuraBot, NeuraSheet e NeuraWave | NeuraBot, NeuraSheet e NeuraWave |
| IA por mês | 2.200 créditos (1.200 Bot, 400 Sheet, 600 Wave) | 8.000 créditos (4.000 Bot, 1.800 Sheet, 2.200 Wave) |
| Memória | Cada produto lembra só do seu, 30 dias | Integrada entre os produtos, sem prazo |
| NeuraBot | 1 canal | 4 canais |
| NeuraSheet | 15 planilhas, 1 conexão de dados | 200 planilhas, 10 conexões, busca automática |
| NeuraWave | 30 posts/mês, 2 redes | 200 posts/mês, 4 redes, aprende com os resultados |
| Backups | 7 dias | 30 dias |

Produto avulso: NeuraBot R$ 59,90, NeuraSheet R$ 29,90 e NeuraWave R$ 39,90 por mês. Funciona no nível Essencial só daquele produto.

1 crédito é mais ou menos 1.000 palavras lidas pela IA. Cada produto tem a sua cota, e todas renovam no dia 1º.
Quando a cota de um produto acaba, só a IA daquele produto pausa; o resto continua funcionando.

## Pagamento

- Pix, cartão e boleto, pelo Mercado Pago, numa tela dentro do site. Precisa estar logado para comprar.
- Pix e cartão liberam na hora. Boleto libera quando o banco confirma (até 3 dias úteis).
- O NeuraManager abre depois da primeira compra aprovada.

## Conta e segurança

- Esqueci a senha: em Entrar, clique em "Esqueceu sua senha?" e siga o link do e-mail.
- Verificação em duas etapas: Configurações › Privacidade e segurança. Use um app autenticador
  (Google Authenticator, Microsoft Authenticator, 1Password). Guarde os códigos de recuperação.
- Perdi o celular do 2FA: entre com um código de recuperação. Sem eles, passe para a equipe.
- Passkey (chave de acesso): entra com digital, rosto ou PIN do aparelho, sem senha.
- "Sair de todos os aparelhos" fica em Privacidade e segurança.
- Exportar dados e backups: Privacidade e segurança › Backups e seus dados.

## Produtos

- **NeuraBot**: atende clientes no WhatsApp e no Telegram. Conecte o canal em NeuraManager › NeuraBot.
- **NeuraSheet**: envie .xlsx ou .csv, edite no navegador, peça à Neura para criar ou analisar, baixe em Excel.
  Para receber dados do seu site: aba "Conexões de dados" › "Receber dados do seu site" (gera endereço e token).
  Para buscar dados de um site: "Buscar dados de um site" e depois "Buscar dados agora".
- **NeuraWave**: planeja, escreve e agenda posts para Instagram e TikTok.
- **Instruções e memória**: NeuraManager › Neura. Prompt para todas as IAs e um para cada produto.
  O cliente vê, busca e apaga o que a Neura lembra.
