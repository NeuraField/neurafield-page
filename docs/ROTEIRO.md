# Roteiro: onde estamos e o que falta

Guia de trabalho do projeto, atualizado em 27/12/2026. Detalhes técnicos em [ARQUITETURA.md](ARQUITETURA.md), limites dos
servidores em [deploy-render.md](deploy-render.md), suporte em [SUPORTE.md](SUPORTE.md) e o passo a passo de cada serviço no
[README](../README.md).

## O que está pronto

**Site** (`https://neurafield.com.br`, Cloudflare)
- Página inicial com demonstração dos três produtos, uma página para cada produto (`/neurabot`, `/neurasheet`,
  `/neurawave`), `/planos`, `/servicos` (pedido de orçamento) e `/sobre`.
- Cada página pública tem o próprio título e a própria prévia no Google e no WhatsApp.
- Tema claro, escuro e alto contraste, tamanho de letra ajustável e uso inteiro pelo teclado.
- NeuraPlace, checkout do Mercado Pago dentro do site, pedidos e assinaturas.
- Conta: confirmação de e-mail, duas etapas, passkeys, backups, exportar e excluir os dados.
- Sino de avisos: cliente esperando no bot, post com erro, cota de IA acabando.
- Painel NF: receita, despesas, clientes em teste, indicações, parcerias, depoimentos e suporte.

**Produtos** (`neuraflow`, Render)
- **NeuraBot:** chat no site do cliente (uma linha de código), Telegram, e passagem para uma pessoa. WhatsApp pronto no
  código, esperando a liberação da Meta.
- **NeuraSheet:** confere, organiza e resume planilhas, com relatório em Excel.
- **NeuraWave:** plano de posts, agenda e publicação. Instagram e TikTok esperando a liberação das redes.

## O que falta, em ordem

1. **Banco e servidores:** olhar o uso no Neon e no Render toda semana. Passar o Neon para o plano Launch (paga só o que
   usa) e, com o primeiro cliente pagante, a neura-api para o Render Starter. Contas em [deploy-render.md](deploy-render.md).
2. **Groq no plano pago por uso, com limite de gasto.** O grátis para em 100 respostas por dia, somando todos os clientes.
3. **Compra de teste com Pix de verdade**, do pagamento à liberação do produto.
4. **TikTok:** registro TXT no Cloudflare, *Verify*, links do app e
   `https://neura-api-p7ji.onrender.com/oauth/tiktok/callback` como endereço de retorno. Chaves no Render da neura-api.
5. **Meta:** portfólio e app no nome do responsável, com
   `https://neura-api-p7ji.onrender.com/oauth/instagram/callback`. Chaves no Render da neura-api.
6. **R2** (arquivos de foto e vídeo): bucket, domínio `midia.neurafield.com.br` e chaves no Render da neura-api.
7. **Vídeo da análise** do TikTok e da Meta.
8. **NeuraMetrics no ar**, em repositório privado. Passo a passo no `NeuraMetrics/README.md`.
9. **Empresa aberta**, com um responsável e um contador.

Depois dos primeiros 10 a 20 clientes: imagem e vídeo com IA, plano Empresa e API para integrar com outros sistemas.

## Como publicar

1. Rodar os testes: `cd backend && npm test` e `cd frontend && npm run build`. Na neuraflow, `pytest`.
2. Subir **primeiro a neura-api** e esperar `https://neura-api-p7ji.onrender.com/health` responder.
3. Subir o site. O Cloudflare compila sozinho a cada push na `main`; o Render publica a API.
4. Mudou o `render.yaml`? Render → **Blueprints** → **Manual Sync**. Valores já colados no painel continuam.

## Regras das credenciais

- Chaves secretas vão **só** no painel do Render ou do Cloudflare. Nunca no chat, no GitHub nem em print.
- Nunca troque `CHAVE_CIFRA`, `NEURA_CHAVE_CIFRA` nem `JWT_SECRET` com o site no ar: as contas conectadas e as sessões
  param de funcionar.
- Guarde os **códigos de recuperação** de cada conta com duas etapas (Neon, Render, Cloudflare, Mercado Pago, Resend,
  GitHub) num lugar seguro.
- Mercado Pago, Meta e TikTok ficam no nome de um responsável maior de 18 anos.
