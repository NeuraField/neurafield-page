# Arquitetura — NeuraField v4.0

```
 Navegador ──► Frontend React (GitHub Pages / Vercel)
                   │  fetch + JWT (Authorization: Bearer)
                   ▼
              API Express (Render) ──► PostgreSQL (Neon)
                   ▲        │
       webhook     │        └──► Mercado Pago (cria a preferência de pagamento)
   Mercado Pago ───┘
```

## Frontend (`frontend/`)

React 19 + Vite + TypeScript estrito. Animações com `motion` (respeitam "reduzir animações"), ícones `lucide-react`.

**Rotas** (`src/App.tsx`), todas carregadas sob demanda (lazy):

| Caminho | Página | Login? |
|---|---|---|
| `/` | NeuraHub | — |
| `/neuraplace`, `/neurapartners`, `/neuracollaborators` | módulos | — |
| `/neuramanager` | NeuraManager (bloqueado até a 1ª compra) | — |
| `/conta/acessibilidade`, `/conta/planos` | configurações públicas | — |
| `/conta/perfil`, `/seguranca`, `/pedidos`, `/api-keys`, `/plugins` | conta | sim |
| `/pagamento/:resultado` | volta do Mercado Pago (sucesso, pendente, falha) | sim |
| `/login`, `/cadastro`, `/recuperar-senha`, `/redefinir-senha` | autenticação (fora da casca) | — |

**Provedores** (`src/main.tsx`), de fora para dentro: `Prefs` (tema, fonte, contraste, sons; salvos em
`localStorage` e sincronizados com a API) → `Sound` → `Toast` → `Auth` → rotas.

**Sons** (`context/SoundContext.tsx`): os arquivos de `public/assets/sounds/` tocam pela Web Audio API,
só onde informam algo, para não cansar:
- **clique**: só em ações importantes (botões principais `.btn-primary`, interruptores e elementos com
  `data-sound="click"`). Navegar por menus e links é silencioso e não há som ao passar o mouse;
- **envio, erro e aviso**: nos formulários e nos avisos (toasts);
- dois sons em menos de 350 ms viram um só (ex.: "enviado" seguido do aviso de sucesso).

Respeita a opção "Sons da interface" em Acessibilidade. Use `data-sound="off"` num elemento para silenciá-lo.

**Suporte**: os links "Suporte" abrem o e-mail de `VITE_SUPPORT_EMAIL` (opcional); sem ele, levam ao formulário
de contato do NeuraPartners (`/neurapartners#parceiro`). O `AppShell` rola até a âncora quando o endereço tem `#`.

**Design tokens** em `src/styles/tokens.css`. Temas escuro, claro e alto contraste são variações dos tokens,
ligadas por `data-theme` no `<html>`. O `index.html` aplica as preferências salvas antes da primeira pintura.

**Linguagem visual** (sóbria, de produto corporativo):
- superfícies grafite neutras, bordas de 1px e cantos de 4 a 12px;
- a cor da marca aparece só em ações, ícones e estados, sem degradês nem brilhos;
- fonte Inter no texto e nos títulos; Exo 2 só no logotipo;
- animações curtas de entrada (até 12px de deslocamento);
- a exceção é a **órbita** da página inicial (`components/home/Orbit.tsx`): os módulos giram em volta do logo,
  todos no mesmo ritmo (para os nomes nunca se encostarem), e cada órbita tem uma bolinha azul com velocidade própria. Passar o mouse num nome para as órbitas, abre a descrição e transforma o
  logo no ícone do módulo; passar o mouse no logo afasta as órbitas e faz os nomes balançarem.
  Tudo fica parado com "Reduzir animações";
- a página inicial mostra uma prévia ilustrativa do NeuraManager e só promete o que o sistema já faz
  (senhas com bcrypt, pagamento pelo Mercado Pago, PostgreSQL com SSL, e-mail verificado).

**API** — toda chamada passa por `src/lib/api.ts`, que envia o token e trata a sessão expirada.
Se a API estiver fora do ar, o catálogo usa os dados de `lib/catalog-fallback.ts`.

**Pasta base** — `BASE_PATH` (variável do build) define o prefixo: `/neurafield-page/` no GitHub Pages e `/` no resto.
O GitHub Pages não conhece as rotas do React, por isso o deploy copia `index.html` para `404.html`.

## Backend (`backend/`)

Express + `pg` (SQL puro, sem ORM) + Zod + JWT + bcrypt (12 rodadas) + helmet + rate limit.

```
routes → middlewares (autenticar, validar, limite) → controllers → services / repositories → db
```

- `src/db/index.js` mantém um pool de conexões com SSL. Exporta `query`, `transaction` e `useDriver`
  (usado pelos testes e pelo `dev:memoria` para trocar o Neon pelo PGlite).
- `src/db/migrate.js` aplica `migrations/*.sql` em ordem, uma vez cada, e registra em `schema_migrations`.
  Roda sozinho ao iniciar (`npm start`) ou com `npm run migrate`. **Nunca edite uma migration que já rodou**:
  crie a próxima (`003_...sql`).

### Banco de dados

| Tabela | Para quê |
|---|---|
| `users` | conta, papel, plano atual + validade, preferências (jsonb), campos de 2FA |
| `password_resets` | tokens de recuperação de senha (guardados como hash SHA-256, valem 1 h) |
| `plans` | planos com preço mensal e anual (em centavos) |
| `products` | produtos, serviços, pacotes e integrações |
| `orders` · `order_items` | pedidos e seus itens (preço copiado no momento da compra) |
| `user_products` | o que cada usuário já comprou (e até quando vale) |
| `payment_events` | cada notificação do Mercado Pago (evita processar a mesma duas vezes) |
| `api_keys` | chaves de API (só o hash) — rotas ainda por fazer |

Valores em dinheiro são sempre **inteiros em centavos**.

### Cadastro e e-mail

`services/emailDomain.service.js` recusa o e-mail quando:

- o formato é inválido;
- o domínio parece erro de digitação (`gmial.com` → "Você quis dizer gmail.com?");
- o domínio é de e-mail temporário;
- o domínio não tem servidor de e-mail (registro MX).

O resultado fica em cache por 24 h. Se o DNS falhar por outro motivo, o cadastro é aceito, para não travar
ninguém. Para desligar a checagem de MX: `EMAIL_CHECK_MX=false`.

### Administração do catálogo

- Papel efetivo: quem está em `ADMIN_EMAILS` é sempre `admin` (`users.repo.papel`). Fora isso vale a coluna `users.role`.
- As rotas de escrita exigem `autenticar` + `autorizar('admin')`. O frontend só esconde os botões; quem protege é a API.
- Criar gera o `slug` a partir do nome (sem acento, único, inclusive entre excluídos). Renomear **mantém** o slug,
  para não quebrar links nem pedidos.
- Excluir é lógico (`ativo = false`): o item some do catálogo, mas os pedidos antigos continuam apontando para ele.
- Frontend: `components/admin/CatalogAdmin.tsx` traz o menu ⋯, as janelas de edição e os hooks
  `useProductAdmin` / `usePlanAdmin`, usados no NeuraPlace e em Planos.

### E-mails

`services/email.service.js` envia pelo Resend quando há `RESEND_API_KEY`. Os modelos são boas-vindas e
recuperação de senha. Sem a chave, o e-mail só vai para o log (com o link, fora de produção). Uma falha no envio
nunca derruba o cadastro, e a recuperação de senha responde sem esperar o envio, para o tempo de resposta não
revelar se o e-mail tem conta.

### Fluxo de compra

1. `POST /pedidos/checkout` com um plano ou produtos. Os preços vêm **sempre do banco**, nunca do navegador.
   A API cria o pedido como `pendente` e uma preferência no Mercado Pago, e devolve o `checkoutUrl`.
2. O usuário paga no Mercado Pago e volta para `/pagamento/sucesso|pendente|falha`. A página consulta o pedido.
3. O Mercado Pago chama `POST /pagamentos/webhook`. A API:
   - confere a assinatura (`MP_WEBHOOK_SECRET`);
   - busca o pagamento na API do Mercado Pago (nunca confia no corpo da notificação);
   - confere valor e moeda;
   - atualiza o pedido numa transação.
4. Com o pedido `pago`: o plano ganha validade (renovar soma ao tempo que ainda falta), os produtos entram
   em `user_products` e o **NeuraManager é liberado**. Com `reembolsado`, os itens são retirados.

Se o valor não bater, o pedido vai para `em_analise`. Todo o processamento é idempotente.

### Mapa de rotas

| Módulo | Rota | Status |
|---|---|---|
| Saúde | `GET /health` (testa o banco) | ✅ |
| Auth | `POST /auth/cadastro`, `/auth/login`, `/auth/recuperar-senha`, `/auth/redefinir-senha` | ✅ |
| Usuário | `GET/PATCH /usuarios/perfil`, `PUT /usuarios/senha`, `PUT /usuarios/preferencias`, `GET /usuarios` (admin) | ✅ |
| Catálogo | `GET /planos`, `GET /produtos?categoria=`, `GET /produtos/:slug` | ✅ |
| Catálogo (admin) | `POST /produtos`, `PATCH/DELETE /produtos/:slug`, `POST /planos`, `PATCH/DELETE /planos/:slug` | ✅ |
| Pedidos | `GET /pedidos`, `POST /pedidos/checkout`, `GET /pedidos/:id` | ✅ |
| Pagamentos | `POST /pagamentos/webhook` (Mercado Pago) | ✅ |
| NeuraManager | `GET /manager/resumo` (exige compra) | ✅ |
| NeuraManager | `PATCH /manager/produtos/:slug/config` | 501 |
| Catálogo | `/parceiros`, `/colaboradores` | 501 |
| Segurança | `/seguranca/2fa/*`, `/seguranca/passkeys`, `/seguranca/sessoes`, `/seguranca/exportar-dados` | 501 |
| API Keys | `GET/POST /api-keys`, `DELETE /api-keys/:id` | 501 |
| Plugins | `GET /plugins`, `PUT /plugins/:id` | 501 |

Rotas 501 respondem "em desenvolvimento". Enquanto isso, as telas de API Keys e Plugins funcionam só no navegador (simulação).

### Próximas etapas

1. 2FA TOTP (ex.: `otplib`) e passkeys (ex.: `@simplewebauthn/server`).
2. API Keys: gerar com `crypto.randomBytes`, salvar só o hash e checar o domínio pelo cabeçalho `Origin`.
3. Configurações dos produtos no NeuraManager (hoje os interruptores são só visuais).
4. Upload de foto de perfil (ex.: Cloudinary ou S3).
5. Confirmação de e-mail por link (o campo `email_verificado` já existe).
6. Parceiros e colaboradores vindos do banco.
