# Arquitetura — NeuraField v4.0

```
 Navegador ──► Frontend React (Cloudflare)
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
| `/neuramanager/neurabot`, `/neurasheet`, `/neurawave`, `/neura` | abas do NeuraManager (`components/manager/ManagerNav.tsx`): os três produtos e a **Memória da Neura** (instruções, memória e uso de IA) | sim |
| `/conta/acessibilidade`, `/conta/planos` | configurações públicas | — |
| `/conta/perfil`, `/seguranca`, `/pedidos`, `/api-keys`, `/plugins` | conta | sim |
| `/checkout?produto=…` · `/checkout/:pedido` | resumo + conta gerenciada → formulário de pagamento | sim |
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
A ordem das abas do menu também é uma preferência (`menuOrdem`): vazia, vale a de `lib/nav.tsx`.

**Linguagem visual** (empresa séria, direta e fácil de ler):
- fundo azul-tinta e **uma cor de ação só**, o anil, em botões, links e item ativo. O **tema escuro é o de fábrica**;
  claro e alto contraste ficam em Acessibilidade. Nada de degradê, brilho, vidro ou fundo quadriculado;
- **Archivo** em tudo (um pouco larga nos títulos, peso 600, inteiros numa cor só); Exo 2 só no nome da marca;
  JetBrains Mono só em código;
- o colorido fica no **átomo** da página inicial e nos três produtos, com as cores do logo: violeta no NeuraBot
  (`--cor-bot`), azul no NeuraSheet (`--cor-sheet`) e ciano no NeuraWave (`--cor-wave`);
- `.tinta` marca os blocos que são sempre azul-tinta com texto claro, em qualquer tema: menu lateral, lado do login,
  chamada final da página inicial e rodapé. No alto contraste a classe não faz nada;
- toda página usa a mesma margem (`--margem`): o conteúdo fica no meio, com até 1200px, na mesma linha do rodapé;
- linha fina no lugar de caixa sempre que der; aviso tem a cor do estado no fundo e na borda inteira (`.notice`);
- nada entra na tela com animação ao rolar. O movimento fica no átomo e no que responde a um clique;
- textos dizem o que a coisa faz, em frase comum: sem slogan em dupla, rótulo em maiúsculas ou seta nos botões;
- paleta de destaque em Acessibilidade: tabela `CORES` do `PrefsContext`, com os tons de cada tema. Os tons do anil
  moram em `tokens.css`;
- logo: `public/assets/imgs/nflogo.webp` e favicon `nf-favicon.png`. A imagem de compartilhamento (`og.jpg`) usa o átomo.

**Página inicial** (`pages/Hub.tsx` + `styles/home.css`): o que os produtos fazem, o NeuraManager, como começar, quanto
custa, as condições (pagamento, cancelamento, reembolso, dados) e as perguntas. Só entra o que o sistema já faz; o que
depende da Meta e do TikTok aparece com o relógio (`aviso`, em `lib/vitrine.ts`).
- **Átomo** (`components/home/Orbit.tsx`): os produtos na órbita de dentro, as áreas na de fora e um elétron com rastro
  em cada órbita. Os nomes giram todos no mesmo ritmo, para nunca se encostarem. Passar o mouse num nome para tudo e
  transforma o logo no ícone dele; passar no logo afasta as órbitas. Parado com "Reduzir animações".
  O botão do canto pausa o giro; com "Reduzir animações" ligado ele já nasce parado;
- **cenas dos produtos** (`components/home/Demonstracao.tsx`): uma padaria fictícia, com a cor dela, e a página diz que é
  exemplo. As mesmas cenas abrem as páginas dos produtos;
- **foto do NeuraManager** (`public/assets/imgs/neuramanager-*.webp`): tela de verdade com uma conta de exemplo, no tema
  da pessoa (escuro ou claro) e com um corte próprio para o celular. Mudou a tela? Tire outra.

**Outras páginas do site**: usam as peças de `styles/marca.css` (`.pag-topo` + `.sec-head`, `.prod-card`, `.passos`,
`.porque`, `.seg-grid`, `.faq-sec`, `.cta-final`). No **NeuraPlace** vêm primeiro os pacotes Essencial e Core e depois os
três produtos separados. Os textos dos produtos ficam em `lib/vitrine.ts`; o preço com desconto e a faixa, em
`components/loja/Preco.tsx`.

**API** — toda chamada passa por `src/lib/api.ts`, que envia o token e trata a sessão expirada.
Se a API estiver fora do ar, o catálogo usa os dados de `lib/catalog-fallback.ts`.

**Pasta base** — `BASE_PATH` (variável do build) define o prefixo: `/neurafield-page/` no GitHub Pages e `/` no resto.
O GitHub Pages não conhece as rotas do React, por isso o deploy copia `index.html` para `404.html`.

### Tour de boas-vindas (`components/tour/Tour.tsx`)

- Abre sozinho no primeiro login de cada conta, nas telas da plataforma (fica salvo no navegador em
  `nf.tour.v1.<id do usuário>`). O menu da conta tem **"Ver o tour de novo"** (evento `nf:tour`).
- Escurece a tela, destaca um elemento e explica num balão com seta: boas-vindas, NeuraPlace, NeuraManager,
  busca, conta e o botão Ajuda. No celular, o passo do NeuraPlace/NeuraManager vira "O menu fica aqui".
- Cada alvo tem `data-tour="..."` (`nav:/neuraplace`, `nav:/neuramanager`, `menu`, `busca`, `conta`, `ajuda`).
  Passos com alvo invisível são pulados. Para mudar textos ou passos, edite `PASSOS` no componente.
- Teclado: → avança, ← volta, Esc fecha. Respeita "Reduzir animações".

### API acordando (plano grátis do Render)

- `acordarApi()` (`lib/api.ts`) chama `/health` quando o site abre, em `main.tsx`.
- Toda chamada que passa de 2,5 s avisa `onLentidao`; o componente `ServidorAcordando` mostra
  "Conectando ao servidor…" até a última chamada lenta terminar.
- Um monitor do UptimeRobot no `/health` a cada 5 min evita que a API durma.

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
| `product_settings` | por usuário e produto: conta gerenciada (NeuraBot/NeuraWave) e configuração (personalização, avisos, acessibilidade) |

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

- Cargos (`src/config/cargos.js`): `dono` vem de `ADMIN_EMAILS`; os outros (`admin`, `suporte`, `membro`,
  `parceiro`, `colaborador`) ficam em `users.cargo` e o dono define na aba Equipe do painel. Cada cargo libera
  permissões do painel (`exigirPermissao`); em produção o painel exige 2FA. Equipe e parceiro usam os 3 produtos de graça no
  nível Core, colaborador só a NeuraWave (Essencial); IA sem limite só para `OWNER_EMAILS`. `role` ("admin"/"user") continua só por compatibilidade.
- Pedidos de parceria: `POST /parceiros/solicitacoes` (público, com limite e campo escondido contra robôs) → tabela
  `parcerias` → aba Parceiros do painel e e-mail para `ADMIN_EMAILS`.
- Parceiros em destaque: `PUT /nf-painel/parceiros/:id/destaque` grava logo, frase e link; `GET /parceiros` (público) mostra só
  parceria aprovada, com autorização da empresa e no ar. Aprovar não dá os produtos de graça: isso é o cargo `parceiro`, na aba Equipe.
- Comissão de quem indica (`services/indicacoes.service.js`, tabela `comissoes`): qualquer conta de fora da equipe cria um código
  (`POST /indicacoes` → `users.codigo_indicacao`), que vira o link `/?de=codigo` e fica em `users.origem` de quem se cadastra. O pagamento da
  primeira compra do cliente registra a comissão na mesma transação, com a porcentagem daquele dia. As faixas estão em `cargos.js`
  (parceiro 10% a 50%, colaborador 10% a 30%, todos começam em 10%). A situação sai do pedido: libera depois do prazo de desistência,
  se não houver reembolso pedido nem disputa no Mercado Pago (`gateway_status = in_mediation`), e é cancelada se o dinheiro voltar. Aí a vez
  passa para a compra seguinte do cliente que ainda vale. O site não paga: a aba Comissões marca o que foi pago, e o valor entra nas despesas
  do mês. Conta excluída com comissão em aberto: o contato fica num chamado `comissao-<id>` do Suporte e some 30 dias depois de tudo pago.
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

0. "Comprar" no NeuraPlace leva para `/checkout?produto=<slug>`. Sem login, o site manda para `/login`
   (com link para o cadastro) e depois volta para o checkout: **não dá para comprar sem conta**.
   NeuraBot e NeuraWave pedem a **conta que vão gerenciar** (nome de usuário, e-mail e redes), sem chave de API.
   Isso vai no item do pedido (`order_items.ativacao`) e é obrigatório para esses dois produtos.
1. `POST /pedidos/checkout` com um plano ou produtos. Os preços vêm **sempre do banco**, nunca do navegador.
   A API cria o pedido como `pendente` e uma preferência no Mercado Pago.
2. O site abre `/checkout/:pedido` com o **Payment Brick** do Mercado Pago (cartão, Pix, boleto) dentro da página.
   O cartão é digitado em campos do próprio Mercado Pago, que devolvem um token; `POST /pedidos/:id/pagar` cria o
   pagamento com o valor do pedido (nunca o do navegador). Cartão recusado pode tentar de novo no mesmo pedido.
   Pix mostra o QR Code e a tela acompanha até cair. Sem `MP_PUBLIC_KEY`, o site usa o Checkout Pro (redireciona).
3. O Mercado Pago chama `POST /pagamentos/webhook`. A API:
   - confere a assinatura (`MP_WEBHOOK_SECRET`);
   - busca o pagamento na API do Mercado Pago (nunca confia no corpo da notificação);
   - confere valor e moeda;
   - atualiza o pedido numa transação.
4. Com o pedido `pago`: o plano ganha validade (renovar soma ao tempo que ainda falta), os produtos entram
   em `user_products`, a conta gerenciada vai para `product_settings` e o **NeuraManager é liberado**.
   Com `reembolsado`, os itens são retirados.

Se o valor não bater, o pedido vai para `em_analise`. Todo o processamento é idempotente.

### Assinaturas e desconto de primeira compra (migração 006)

- **Produtos e planos são recorrentes**; pacotes são únicos. Um pedido não mistura os dois, nem mensal com anual (422).
  Assinatura só aceita cartão (422 para Pix/boleto). Com `renovacao: 'avulsa'` o cliente paga **um período só**, por Pix,
  boleto ou cartão, sem renovar.
- **Validade do acesso** (`acesso.service.js`): sempre recalculada a partir dos pedidos pagos, nunca somada no susto. Toda
  mudança avisa a neura-api alguns segundos depois (`sincronia.service.js`).
- **Conferência** (`cobranca.service.js`, a cada rodada das tarefas): busca no Mercado Pago o que o webhook não trouxe,
  tenta de novo os cancelamentos que falharam e manda os lembretes. Renovação atrasada tem 5 dias de folga.
- **Desistir em 7 dias** (`POST /pedidos/:id/desistir`): para as cobranças e abre um chamado. O dinheiro é devolvido por
  uma pessoa, no painel do Mercado Pago; o acesso sai quando o reembolso chega.
- `POST /pedidos/:id/pagar` com cartão cria uma **PreApproval** no Mercado Pago (`external_reference = sub:<id>`),
  guardada em `subscriptions` (`pendente` → `ativa` → `pausada`/`cancelada`). Sem `MP_PUBLIC_KEY`, o checkout cria a
  assinatura pendente e manda o cliente para o `init_point` do Mercado Pago.
- Webhook: `payment`, `subscription_authorized_payment` (cobrança mensal) e `subscription_preapproval` (status).
  A **primeira cobrança aprovada** paga o pedido inicial; as seguintes criam um **pedido de renovação** com os mesmos
  itens. Um índice único em `orders.gateway_payment_id` impede pagar a mesma cobrança duas vezes.
- **Desconto**: `DESCONTO_PRIMEIRA_COMPRA`% (padrão 20) para contas sem nenhum pedido pago. Fica em
  `orders.subtotal_centavos`/`desconto_centavos`. Reconferido na hora de pagar (409 se já foi usado em outro pedido).
  Depois da primeira cobrança, o valor da assinatura volta ao preço cheio.
- `GET /pedidos/desconto`, `GET /pedidos/assinaturas`, `POST /pedidos/assinaturas/:id/cancelar` (para as próximas
  cobranças; o acesso continua até `expira_em`).

### Mapa de rotas

| Módulo | Rota | Status |
|---|---|---|
| Saúde | `GET /health` (não consulta o banco) · `GET /health/banco` (consulta; só para diagnóstico) | ✅ |
| Auth | `POST /auth/cadastro`, `/auth/login`, `/auth/recuperar-senha`, `/auth/redefinir-senha` | ✅ |
| Usuário | `GET/PATCH /usuarios/perfil`, `PUT /usuarios/senha`, `PUT /usuarios/preferencias`, `GET /usuarios` (admin) | ✅ |
| Catálogo | `GET /planos`, `GET /produtos?categoria=`, `GET /produtos/:slug` | ✅ |
| Catálogo (admin) | `POST /produtos`, `PATCH/DELETE /produtos/:slug`, `POST /planos`, `PATCH/DELETE /planos/:slug` | ✅ |
| Pedidos | `GET /pedidos`, `POST /pedidos/previa`, `POST /pedidos/checkout` (`renovacao`: `automatica` ou `avulsa`), `GET /pedidos/:id`, `POST /pedidos/:id/pagar`, `POST /pedidos/:id/desistir` | ✅ |
| Assinaturas | `GET /pedidos/desconto`, `GET /pedidos/assinaturas`, `POST /pedidos/assinaturas/:id/cancelar` | ✅ |
| Pedidos (teste) | `POST /pedidos/:id/simular` (só com `PAGAMENTO_SIMULADO=true` fora de produção) | ✅ |
| Pagamentos | `POST /pagamentos/webhook` (Mercado Pago), `GET /pagamentos/config` (chave pública) | ✅ |
| NeuraManager | `GET /manager/resumo` (exige compra) | ✅ |
| NeuraManager | `GET/PATCH /manager/produtos/:slug/config` (conta gerenciada, personalização, acessibilidade) | ✅ |
| Catálogo | `GET /parceiros` (em destaque) | ✅ |
| Indicação | `GET /indicacoes` (link e vendas de quem está logado), `POST /indicacoes` (cria o link) | ✅ |
| Painel | `GET/PATCH /nf-painel/comissoes` (`financeiro`), `PUT /nf-painel/comissoes/pessoas/:id` (`equipe`) | ✅ |
| Catálogo | `/colaboradores` | 501 |
| Segurança | `/seguranca/2fa/*`, `/seguranca/passkeys`, `/seguranca/sessoes`, `/seguranca/exportar-dados` | 501 |
| API Keys | `GET/POST /api-keys`, `DELETE /api-keys/:id` | 501 |
| Plugins | `GET /plugins`, `PUT /plugins/:id` | 501 |

Rotas 501 respondem "em desenvolvimento". Enquanto isso, as telas de API Keys e Plugins funcionam só no navegador (simulação).

### Próximas etapas

1. 2FA TOTP (ex.: `otplib`) e passkeys (ex.: `@simplewebauthn/server`).
2. API Keys: gerar com `crypto.randomBytes`, salvar só o hash e checar o domínio pelo cabeçalho `Origin`.
3. Enviar de verdade os avisos escolhidos em "Personalizar" (e-mail, resumo semanal, alerta de limite): a escolha já fica salva.
4. Upload de foto de perfil (ex.: Cloudinary ou S3).
5. Confirmação de e-mail por link (o campo `email_verificado` já existe).
6. Colaboradores vindos do banco.
