# Roteiro — onde estamos e o que falta

Guia de trabalho do projeto. Detalhes técnicos estão em [ARQUITETURA.md](ARQUITETURA.md) e o passo a passo
de cada serviço no [README](../README.md).

## ✅ O que já está feito

**Site (frontend)**
- Refeito em React + TypeScript, com visual corporativo: grafite neutro, fonte Inter e animações discretas.
- Página inicial com a **órbita interativa**: os módulos giram em volta do logo e reagem ao mouse.
- Telas: NeuraHub, NeuraPlace, NeuraPartners, NeuraCollaborators, NeuraManager, Planos, login, cadastro,
  recuperar senha, perfil, segurança, pedidos, API Keys, plugins, acessibilidade e resultado do pagamento.
- Temas escuro, claro e alto contraste. Sons só nas ações importantes.
- **Modo administrador**: quem está em `ADMIN_EMAILS` cria, edita, renomeia, muda preço, destaca e exclui
  produtos, pacotes e planos pelo menu ⋯ de cada card.
- No ar na **Vercel** (conta pessoal), publicando a branch `main`.

**API (backend)**
- Node + Express + PostgreSQL (SQL puro). As tabelas são criadas sozinhas quando a API liga.
- Cadastro com checagem real do e-mail, login, recuperação de senha e perfil.
- Compras pelo **Mercado Pago** (Pix, cartão e boleto), com webhook. A compra libera o NeuraManager.
- Envio de e-mails pelo **Resend** (boas-vindas e recuperação de senha).
- 28 testes automáticos (`cd backend && npm test`).
- Pronta para o **Render** (`render.yaml`), mas **ainda não está no ar**.

## ⏳ Próximos passos, em ordem

### 1. Neon (banco): refazer na região certa (5 min)
A região não muda depois de criada, e o banco precisa ficar perto da API.
1. console.neon.tech → abra o projeto criado em South America → **Settings** → **Delete project**.
   Ele está vazio, então não se perde nada.
2. **New Project**:
   - Name: `neurafield`;
   - Region: **AWS US East 1 (N. Virginia)**.
3. Botão **Connect** → deixe **Connection pooling** ligado → copie a linha `postgresql://...`.
4. Guarde num bloco de notas. É a `DATABASE_URL` e **não vai no chat nem no GitHub**.

### 2. Render (API): colocar no ar (10 min)
1. render.com → **Sign up with GitHub** → autorize a organização **NeuraField**.
2. **New +** → **Blueprint** → repositório `neurafield-page`, branch `main`.
3. Preencha:
   - `DATABASE_URL`: a linha do Neon;
   - `ADMIN_EMAILS`: os e-mails que podem editar o catálogo, separados por vírgula;
   - os outros podem ficar para depois.
4. **Apply** e espere de 3 a 5 minutos.
5. Teste: abra `https://ENDERECO-DA-API/health`. Tem que aparecer `"banco":"conectado"`.
6. Mande no chat **só o endereço da API** e **o endereço do site na Vercel**. Com eles, o CORS
   (permissão para o site falar com a API) e o `FRONTEND_URL` são ajustados no `render.yaml`.

> Variáveis podem ser mudadas a qualquer hora: Render → serviço `neurafield-api` → aba **Environment** →
> **Save Changes**. Ele reinicia sozinho.

### 3. Vercel: ligar o site à API (3 min)
Projeto → **Settings** → **Environment Variables** → `VITE_API_URL` = endereço da API →
**Deployments** → **⋯** → **Redeploy**.

### 4. Teste juntos
Criar conta → sair → entrar → "esqueci a senha" → editar um produto com um e-mail administrador.

### 5. Mercado Pago, com a conta de um responsável maior de 18 anos (15 min)
1. mercadopago.com.br/developers → **Suas integrações** → **Criar aplicação**:
   - Pagamentos online;
   - Checkout Pro.
2. **Credenciais de teste** → copie o **Access Token** (`TEST-...`) → Render: `MP_ACCESS_TOKEN`.
3. **Webhooks** → **Configurar notificações**:
   - URL: `https://ENDERECO-DA-API/pagamentos/webhook`;
   - evento: **Pagamentos**;
   - salve e copie a **Assinatura secreta** → Render: `MP_WEBHOOK_SECRET`.
4. Teste uma compra com os cartões de teste do Mercado Pago.

> A conta fica no nome do responsável, e é para ela que vai o dinheiro. Os códigos de recuperação do 2FA ficam
> guardados com o responsável também.

### 6. Resend, para os e-mails (5 min)
resend.com → **API Keys** → **Create API Key** (Sending access) → copie na hora → Render: `RESEND_API_KEY`.
Sem domínio próprio, ele só entrega no e-mail da própria conta Resend. Para testar, serve.

## 🔐 Regras das credenciais
- Chaves secretas (`DATABASE_URL`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `RESEND_API_KEY`) vão **só** no Render.
  Nunca no chat, no GitHub nem em print.
- Guarde os **códigos de recuperação** de toda conta com verificação em duas etapas (Neon, Render, Vercel,
  Mercado Pago, Resend, GitHub) num lugar seguro. Foi a falta deles que travou a conta antiga da Vercel.

## 🧩 Depois do deploy (código)
1. Confirmação de e-mail por link no cadastro.
2. Verificação em duas etapas (app autenticador + códigos de recuperação).
3. Foto de perfil (guardar as imagens, por exemplo no Cloudinary).
4. API Keys de verdade (hoje só simulam no navegador).
5. Configurações dos produtos no NeuraManager (hoje os interruptores são visuais).
6. Parceiros e colaboradores vindos do banco, editáveis pelo administrador.
7. Páginas de Termos de uso e Privacidade, com ajuda de um responsável ou advogado.

## ❓ Pendências para decidir
- **NeuraFlow/NeuraBot:** há trabalho em andamento na branch `backend/0002-ms-integracao-neuraflow`, que usa o
  mesmo banco e a mesma API. Antes de mexer no backend, confirmar de quem é e em qual branch seguir.
- **Hospedagem do site:** a Vercel grátis (Hobby) é só para uso não comercial. Antes de vender de verdade,
  migrar para a **Cloudflare Pages** (grátis e permite uso comercial; leva uns 10 min).
- **Conta antiga da Vercel:** pedir ao suporte (vercel.com/help), pelo Gmail da NF, para apagar a conta.
- **Domínio próprio** (`neurafield.com.br`, por exemplo) e **CNPJ**: quando começar a vender, com um responsável
  e um contador.
