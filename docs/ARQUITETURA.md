# Arquitetura — NeuraField v3.0

## Frontend

HTML + CSS + JavaScript puro (sem build), igual ao site atual, para continuar simples de hospedar na Vercel.

**Organização das pastas.** Na raiz de `frontend/` ficam só o `index.html` e as pastas `css/`, `js/`,
`pages/` (demais páginas, com `pages/conta/` para as configurações da conta), `assets/` (imagens e sons) e `legacy/`.
O `data-root` de cada página é `""` no `index.html`, `"../"` em `pages/` e `"../../"` em `pages/conta/`.
Os caminhos das abas no `shell.js` são sempre relativos à pasta `frontend/` (ex.: `pages/neuraplace.html`).

**Casca compartilhada.** Toda página tem só três "buracos" (`#nf-sidebar`, `#nf-topbar`, `#nf-footer`) e declara no `<body>`:

| atributo        | exemplo       | para quê                                   |
|-----------------|---------------|--------------------------------------------|
| `data-root`     | `""`, `"../"` ou `"../../"` | caminho até a pasta `frontend/`  |
| `data-section`  | `platform` / `settings` | qual menu lateral mostrar        |
| `data-page`     | `hub`, `planos`... | aba marcada como ativa                 |
| `data-crumb`    | `NeuraHub`    | texto do caminho no topo                   |

`js/ui/shell.js` desenha a barra lateral, a barra superior e o **dropdown da conta**.
Para adicionar uma aba nova, edite só a lista `PLATFORM` ou `SETTINGS` nesse arquivo.

**Design tokens.** Cores, fontes e raios ficam em `css/tokens.css`. Os temas (escuro, claro, alto contraste),
o estilo da fonte e o "reduzir animações" são variações desses tokens, ligadas por atributos no `<html>`.

**Acessibilidade.** `ui/preferences.js` roda no `<head>` e aplica as preferências salvas antes da página aparecer.
`ui/tts.js` usa a Web Speech API (leitura em voz alta em pt-BR). Todo o site funciona por teclado
(link "Pular para o conteúdo", foco visível, dropdown com setas e Esc).

**API.** Toda chamada ao backend passa por `NF.api` (`core/api.js`), que já envia o token JWT.
Endpoints marcados com `TODO backend` ainda não existem no servidor.

**NeuraManager.** Liberado quando `usuario.produtos` tem pelo menos um item (`NF.session.hasProduct()`).
No backend, o middleware `exigirProduto` faz a mesma checagem nas rotas `/manager/*`.

## Backend

Express + MongoDB (Mongoose) + JWT, separado em camadas:

```
routes  →  validators  →  controllers  →  services / models
                    middlewares (auth, errorHandler)
```

### Roteiro sugerido (próximas etapas)

1. Ligar o login real no front (`DEMO_MODE: false`) e devolver `plano`/`produtos` no `/auth/login`.
2. Catálogo: `Product` + `Plan` + rotas de `catalog.routes.js`.
3. Checkout e webhook de pagamento (`orders.routes.js`) → adicionar produto em `user.produtos`.
4. NeuraManager (`manager.routes.js`).
5. Segurança: 2FA TOTP (ex.: `otplib`), passkeys (ex.: `@simplewebauthn/server`), sessões.
6. API Keys: gerar com `crypto.randomBytes`, salvar só o hash (`bcrypt`/`sha256`), checar `dominios` pelo header `Origin`.
7. Upload de foto de perfil (ex.: Cloudinary ou S3).
8. E-mail transacional (`services/email.service.js`).

### Mapa de rotas

| Módulo | Rota | Status |
|---|---|---|
| Auth | `POST /auth/cadastro`, `POST /auth/login`, `POST /recuperar-senha` | ✅ |
| Usuário | `GET/PATCH /usuarios/perfil`, `PUT /usuarios/senha`, `PUT /usuarios/preferencias` | ✅ |
| Segurança | `/seguranca/2fa/*`, `/seguranca/passkeys`, `/seguranca/sessoes` | 501 |
| API Keys | `GET/POST /api-keys`, `DELETE /api-keys/:id` | 501 |
| Plugins | `GET /plugins`, `PUT /plugins/:id` | 501 |
| Catálogo | `/produtos`, `/planos`, `/parceiros`, `/colaboradores` | 501 |
| Pedidos | `/pedidos`, `/pedidos/checkout`, `/pedidos/webhook` | 501 |
| NeuraManager | `/manager/*` (exige produto comprado) | 501 |
