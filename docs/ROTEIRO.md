# Roteiro — onde estamos e o que falta

Guia de trabalho do projeto. Detalhes técnicos estão em [ARQUITETURA.md](ARQUITETURA.md) e o passo a passo
de cada serviço no [README](../README.md).

## ✅ O que já está feito

**Site (frontend)**
- Refeito em React + TypeScript, com visual calmo e humano (grafite quente, títulos em Bricolage Grotesque, logo nova) e tour de boas-vindas no primeiro login.
- Página inicial com a **órbita interativa**: os módulos giram em volta do logo e reagem ao mouse.
- Telas: NeuraHub, NeuraPlace, NeuraPartners, NeuraCollaborators, NeuraManager, Planos, login, cadastro,
  recuperar senha, perfil, segurança, pedidos, API Keys, plugins, acessibilidade e resultado do pagamento.
- Temas escuro, claro e alto contraste. Sons só nas ações importantes.
- **Modo administrador**: quem está em `ADMIN_EMAILS` cria, edita, renomeia, muda preço, destaca e exclui
  produtos, pacotes e planos pelo menu ⋯ de cada card.
- No ar na **Vercel** (conta pessoal), publicando a branch `main`.

**Produtos NeuraFlow e conta** (integrados em dezembro de 2026)
- NeuraBot, NeuraSheet e NeuraWave no NeuraPlace e no NeuraManager, com ativação depois da compra.
- Checkout dentro do site (formulário do Mercado Pago), 2FA e passkeys, painel da NF e chat de suporte
  ("Ajuda") que responde o FAQ. Detalhes em [SUPORTE.md](SUPORTE.md).

**API (backend)**
- Node + Express + PostgreSQL (SQL puro). As tabelas são criadas sozinhas quando a API liga.
- Cadastro com checagem real do e-mail, login, recuperação de senha e perfil.
- Compras pelo **Mercado Pago** (Pix, cartão e boleto), com webhook. A compra libera o NeuraManager.
- Envio de e-mails pelo **Resend** (boas-vindas e recuperação de senha).
- 48 testes automáticos (`cd backend && npm test`).

**No ar**
- Banco no **Neon**, região AWS US East 1 (N. Virginia).
- API no **Render**: `https://neurafield-api-fc01.onrender.com` (Blueprint do `render.yaml`).
- Site no **Cloudflare** (Worker `neurafield-page`) em `https://neurafield.com.br` (www redireciona para cá), com `VITE_API_URL` apontando para a API. Reserva: `https://neurafield-page.neurafield-official.workers.dev`. A Vercel foi desativada.
- Monitor do **UptimeRobot** em `/health` a cada 5 min, para a API grátis do Render não dormir.
  O site também acorda a API ao abrir e mostra "Conectando ao servidor…" quando ela demora.

## ⏳ Próximos passos, em ordem

### 1. Render: Manual Sync do Blueprint
Depois de cada mudança no `render.yaml` (como a `CHAVE_CIFRA`, que o código novo exige):
Render → **Blueprints** → o blueprint → **Manual Sync**. Variáveis com `sync: false` continuam com o valor
que você colou; as outras seguem o `render.yaml`.

> Variáveis podem ser mudadas a qualquer hora: Render → serviço `neurafield-api` → aba **Environment** →
> **Save Changes**. Ele reinicia sozinho.

### 2. Mercado Pago, com a conta de um responsável maior de 18 anos (15 min)
1. mercadopago.com.br/developers → **Suas integrações** → **Criar aplicação**:
   - Pagamentos online;
   - Checkout Pro.
2. **Credenciais de teste** → copie o **Access Token** (`TEST-...`) → Render: `MP_ACCESS_TOKEN`;
   e a **Public Key** → Render: `MP_PUBLIC_KEY` (abre o pagamento dentro do site).
3. **Webhooks** → **Configurar notificações**:
   - URL: `https://neurafield-api-fc01.onrender.com/pagamentos/webhook`;
   - eventos: **Pagamentos** e **Planos e assinaturas** (cobranças automáticas mensais);
   - salve e copie a **Assinatura secreta** → Render: `MP_WEBHOOK_SECRET`.
4. Teste uma compra com os cartões de teste do Mercado Pago.

> A conta fica no nome do responsável, e é para ela que vai o dinheiro. Os códigos de recuperação do 2FA ficam
> guardados com o responsável também.

### 3. Resend, para os e-mails (5 min)
resend.com → **API Keys** → **Create API Key** (Sending access) → copie na hora → Render: `RESEND_API_KEY`.
Sem domínio próprio, ele só entrega no e-mail da própria conta Resend. Para testar, serve.

### 4. NeuraMetrics no ar (10 min)
Painel privado de métricas da NF, na pasta `NeuraMetrics` ao lado desta. Lê `/nf-painel` e `/nf-painel/metricas`.
1. Suba a pasta para um repositório **privado** no GitHub e importe na Vercel (`VITE_API_URL` = endereço da API).
2. No Render, acrescente o endereço novo em `CORS_ORIGIN`, separado por vírgula do site.
Passo a passo no `NeuraMetrics/README.md`.

## 🔐 Regras das credenciais
- Chaves secretas (`DATABASE_URL`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `RESEND_API_KEY`) vão **só** no Render.
  Nunca no chat, no GitHub nem em print.
- Guarde os **códigos de recuperação** de toda conta com verificação em duas etapas (Neon, Render, Vercel,
  Mercado Pago, Resend, GitHub) num lugar seguro. Foi a falta deles que travou a conta antiga da Vercel.

## 🧩 Depois do deploy (código)
1. Confirmação de e-mail por link no cadastro.
3. Foto de perfil (guardar as imagens, por exemplo no Cloudinary).
4. API Keys de verdade (hoje só simulam no navegador).
5. Configurações dos produtos no NeuraManager (hoje os interruptores são visuais).
6. Parceiros e colaboradores vindos do banco, editáveis pelo administrador.
7. Páginas de Termos de uso e Privacidade, com ajuda de um responsável ou advogado.

## ❓ Pendências para decidir
- **NeuraFlow no ar:** o passo a passo está em `neuraflow/infrastructure/docs/deploy-render.md` (serviço `neura-api`
  no Render grátis + banco `neuraflow` no mesmo projeto do Neon). Depois, no Render do `neurafield-api`, preencher
  `NEURAFLOW_URL` (sem `/` no fim) e `NEURAFLOW_CHAVE_SERVICO` (igual à `NEURA_CHAVE_SERVICO` da neura-api).
  Para o NeuraBot responder o chat de suporte do site, preencher também `SUPORTE_USUARIO_ID`.
  **Não** coloque a neura-api no UptimeRobot: o Render grátis dá 750 h/mês por conta e a API do site já fica acordada.
  Ela dorme quando parada; o site espera até 120 s, mostra "Conectando ao servidor…" e o NeuraManager já a acorda ao abrir.
- **Hospedagem do site:** a Vercel grátis (Hobby) é só para uso não comercial. Antes de vender de verdade,
  migrar para a **Cloudflare Pages** (grátis e permite uso comercial; leva uns 10 min).
- **Conta antiga da Vercel:** pedir ao suporte (vercel.com/help), pelo Gmail da NF, para apagar a conta.
- **Domínio próprio** (`neurafield.com.br`, por exemplo) e **CNPJ**: quando começar a vender, com um responsável
  e um contador.
