# NeuraField — Plataforma (v4.0)

Site e plataforma da NeuraField: **frontend em React** (Vite + TypeScript, visual corporativo com fonte Inter e animações discretas com Motion) e
**API em Node/Express com PostgreSQL** (Neon), cadastro com verificação real do domínio do e-mail
e **compras pelo Mercado Pago** (Checkout Pro — Pix, cartão e boleto).

| Parte | Tecnologia | Onde fica no ar |
|---|---|---|
| Frontend | React 19, Vite, TypeScript, Motion, React Router | GitHub Pages (ou Vercel) |
| API | Node 24, Express, `pg`, Zod, JWT, bcrypt | Render |
| Banco | PostgreSQL | Neon |
| Pagamentos | Mercado Pago Checkout Pro + webhook | — |

---

## Rodando na sua máquina

Precisa do **Node 24** (ou mais novo).

### 1. API (sem precisar do Neon)

```bash
cd backend
npm install
npm run dev:memoria          # PostgreSQL em memória → http://localhost:3000/health
```

`dev:memoria` sobe a API com um Postgres de verdade rodando em memória (PGlite): as tabelas e o catálogo
de exemplo são criados sozinhos e **tudo é apagado quando o servidor para**. Ótimo para testar.

Para usar o banco do Neon:

```bash
cp .env.example .env         # cole a DATABASE_URL do Neon e um JWT_SECRET
npm run dev                  # cria/atualiza as tabelas e sobe a API
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                  # http://localhost:5173
```

> **Não abra o `index.html` direto no navegador** (dois cliques): ele fica com a tela preta, porque um site
> React precisa do Vite para montar a página. Use sempre `npm run dev` e abra http://localhost:5173.
> Para ver a versão final, como vai para o ar: `npm run build` e depois `npm run preview` (http://localhost:4173).

Por padrão o site conversa com `http://localhost:3000`. Para mudar, copie `frontend/.env.example` para
`frontend/.env.local`. Com `VITE_DEMO_MODE=true` a interface aparece já "logada" sem precisar da API.

### 3. Testes da API

```bash
cd backend
npm test                     # 28 testes: cadastro, login, perfil, checkout, webhook, e-mails, administração…
```

---

## Colocando no ar

### Banco — Neon

1. Crie um projeto em [neon.tech](https://neon.tech) na região **AWS US East 1 (N. Virginia)**, a mesma da API no
   Render (`region: virginia` no `render.yaml`). Banco e API na mesma região deixam cada consulta muito mais rápida.
2. Em **Connection string**, marque **Pooled connection** e copie o endereço (`postgresql://…?sslmode=require`).
3. Ele vai na variável `DATABASE_URL` do Render. **Não precisa criar tabelas:** a API roda as migrations
   (`backend/src/db/migrations/*.sql`) toda vez que inicia.

### API — Render

1. No Render: **New → Blueprint** → escolha este repositório. O arquivo `render.yaml` já configura tudo
   (pasta `backend`, `npm start`, health check em `/health`).
2. Ele vai pedir as variáveis secretas:
   - `DATABASE_URL` (Neon);
   - `MP_ACCESS_TOKEN` e `MP_WEBHOOK_SECRET` (Mercado Pago);
   - `ADMIN_EMAILS` (quem pode editar o catálogo);
   - `RESEND_API_KEY` (envio de e-mails).

   O `JWT_SECRET` é gerado sozinho.
3. Se o endereço da API for diferente de `https://neurafield-api.onrender.com`, ajuste `API_PUBLIC_URL`.

> No plano gratuito do Render a API "dorme" depois de um tempo parada e demora uns segundos para acordar.

### Pagamentos — Mercado Pago

1. [Mercado Pago Developers](https://www.mercadopago.com.br/developers) → **Suas integrações** → crie uma aplicação (Checkout Pro).
2. **Credenciais de teste** → copie o *Access Token* (`TEST-…`) para `MP_ACCESS_TOKEN`.
3. **Webhooks** → URL: `https://SEU-ENDERECO-DA-API/pagamentos/webhook`, evento **Pagamentos**.
   Copie a **assinatura secreta** para `MP_WEBHOOK_SECRET`.
4. Teste com os [cartões de teste](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro/additional-content/your-integrations/test/cards).
   Quando estiver tudo certo, troque pelas credenciais de produção.

Sem `MP_ACCESS_TOKEN` a loja continua aparecendo, mas o botão de compra responde que os pagamentos ainda não estão configurados.

> **Os preços do catálogo são exemplos** (`backend/src/db/migrations/002_seed_catalogo.sql`).
> O jeito mais fácil de trocar é pelo próprio site, com um e-mail administrador (veja abaixo).

### E-mails — Resend

1. Crie uma conta em [resend.com](https://resend.com) → **API Keys** → crie uma chave e cole em `RESEND_API_KEY`.
2. Para enviar de um endereço próprio (ex.: `nao-responda@seudominio.com`), adicione o domínio em **Domains**,
   crie os registros DNS que ele mostrar e ajuste `EMAIL_FROM`.
   Sem domínio verificado, o remetente `onboarding@resend.dev` só entrega para o e-mail da própria conta Resend.

Sem a chave, cadastro e recuperação de senha continuam funcionando, mas o e-mail só aparece no log da API.

### Administradores do catálogo

Coloque em `ADMIN_EMAILS` os e-mails (separados por vírgula) que podem mexer no catálogo. Quem entrar com um
desses e-mails vê o botão **Novo produto** no NeuraPlace, a barra **Modo administrador** em Planos e o menu **⋯**
em cada card, com as opções:
- editar tudo, renomear e mudar o preço;
- destacar ou remover o destaque;
- excluir.

Excluir tira o item do catálogo, mas os pedidos antigos continuam registrados. Para dar ou tirar a permissão,
mude a variável no Render; não precisa de deploy de código.

### Frontend — GitHub Pages

1. **Uma vez só:** no GitHub, **Settings → Pages → Build and deployment → Source = GitHub Actions**.
2. **Settings → Secrets and variables → Actions → Variables → New variable:** `VITE_API_URL` = endereço da API no Render.
3. Todo push na `main` que mexer em `frontend/` publica sozinho (`.github/workflows/deploy-frontend.yml`).
   Endereço: https://neurafield.github.io/neurafield-page/

### Frontend — Vercel (opcional)

Importe o repositório e escolha **Root Directory = `frontend`**. O `frontend/vercel.json` cuida do resto.
Coloque `VITE_API_URL` nas variáveis do projeto e adicione o domínio da Vercel em `CORS_ORIGIN` no Render.

---

## Estrutura

```
neurafield-page/
├── frontend/                    React + Vite + TypeScript
│   ├── index.html               aplica tema/fonte salvos antes de a página aparecer
│   ├── public/
│   │   ├── assets/imgs/         logos e favicon
│   │   ├── assets/sounds/       sons da interface (hover, clique, envio, erro, notificação)
│   │   └── legacy/              páginas antigas, guardadas para consulta
│   └── src/
│       ├── main.tsx · App.tsx   provedores e rotas
│       ├── styles/              tokens.css · base.css · components.css · pages.css
│       ├── lib/                 config · api · tipos · formatação · menus
│       ├── context/             preferências · sons · avisos (toasts) · login
│       ├── hooks/               catálogo · checkout
│       ├── components/ui/       botões, cards, switches, animações…
│       ├── components/home/     órbita interativa da página inicial
│       ├── components/admin/    menu ⋯ e janelas de edição do catálogo (só administradores)
│       ├── components/layout/   barra lateral, topo, menu da conta, paleta Ctrl+K
│       └── pages/               NeuraHub, NeuraPlace, …, auth/ e conta/
├── backend/                     API Express + PostgreSQL
│   ├── src/
│   │   ├── server.js · app.js
│   │   ├── config/env.js        todas as variáveis de ambiente
│   │   ├── db/                  conexão, migrate.js e migrations/*.sql
│   │   ├── repositories/        SQL de usuários e catálogo
│   │   ├── services/            Mercado Pago · pedidos · e-mail · domínio do e-mail
│   │   ├── controllers/ · routes/ · middlewares/ · validators/ · utils/
│   │   └── jobs/                tarefas agendadas (vazio)
│   ├── scripts/dev-memoria.js   API com banco em memória
│   ├── tests/                   unit/ · integration/
│   └── .env.example
├── docs/ARQUITETURA.md          como as peças se encaixam + mapa de rotas
├── render.yaml                  blueprint do Render (API)
└── .github/workflows/           deploy do frontend no GitHub Pages
```

Detalhes técnicos, banco de dados e o mapa completo de rotas: [docs/ARQUITETURA.md](docs/ARQUITETURA.md).
Onde o projeto está e o que falta fazer, passo a passo: [docs/ROTEIRO.md](docs/ROTEIRO.md).
