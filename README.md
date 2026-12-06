# NeuraField — Site principal (v3.0)

Frontend novo da NeuraField com a identidade visual da NF, mais o backend reorganizado em camadas
e com espaço reservado para as próximas funcionalidades.

## Como abrir o frontend

Qualquer servidor estático serve. Na pasta do projeto:

```bash
cd frontend
python3 -m http.server 5500      # ou: npx serve .  /  Live Server do VS Code
```

Abra http://localhost:5500.

> **Modo demonstração:** em `frontend/assets/js/core/config.js`, `DEMO_MODE: true` mostra a interface já "logada"
> (com dropdown da conta) sem precisar do backend. Troque `DEMO_HAS_PRODUCT` para `true` para ver o NeuraManager liberado.
> Quando o login real estiver funcionando, coloque `DEMO_MODE: false`.

## Como rodar o backend

```bash
cd backend
cp .env.example .env              # preencha MONGO_URI e JWT_SECRET
npm install
npm run dev                       # http://localhost:3000/health
```

Rotas já funcionando: `/auth/cadastro`, `/auth/login`, `/recuperar-senha`, `/usuarios/perfil` (GET/PATCH),
`/usuarios/senha`, `/usuarios/preferencias`. As demais existem e respondem **501 (em desenvolvimento)** — veja `docs/ARQUITETURA.md`.

## Estrutura

```
neurafield-page/
├── frontend/
│   ├── index.html                 NeuraHub (início)
│   ├── neuraplace.html            NeuraPlace (produtos)
│   ├── neurapartners.html         NeuraPartners
│   ├── neuracollaborators.html    NeuraCollaborators
│   ├── neuramanager.html          NeuraManager (bloqueado até a 1ª compra)
│   ├── conta/                     Páginas do dropdown da conta
│   │   ├── perfil.html            foto, nome, e-mail, troca de senha
│   │   ├── acessibilidade.html    fonte, tema, cores, estilo da fonte, leitura em voz alta
│   │   ├── seguranca.html         2FA, chaves de acesso, sessões, privacidade
│   │   ├── api-keys.html          chaves para sites permitidos
│   │   ├── plugins.html           plugins e extensões
│   │   └── planos.html            planos e pacotes
│   ├── login.html · cadastro.html · recuperarsenha.html   (mantidos do site atual)
│   ├── assets/
│   │   ├── css/   tokens.css · base.css · components.css · pages.css
│   │   ├── js/core/   config.js · session.js · api.js
│   │   ├── js/ui/     shell.js · icons.js · preferences.js · controls.js · tts.js · sounds.js
│   │   ├── js/pages/  um arquivo por página que tem comportamento próprio
│   │   ├── imgs/ · sounds/
│   └── legacy/                    páginas antigas (NeuraLab, NeuraShop, Projetos...) guardadas para consulta
├── backend/
│   ├── src/
│   │   ├── server.js · app.js
│   │   ├── config/        env.js · database.js
│   │   ├── models/        User · ApiKey · Product · Plan · Order
│   │   ├── controllers/   auth · user
│   │   ├── routes/        index + um arquivo por módulo
│   │   ├── middlewares/   auth (JWT, papéis, exigirProduto) · errorHandler
│   │   ├── services/      token · email
│   │   ├── validators/    auth
│   │   ├── utils/         AppError · asyncHandler · notImplemented
│   │   └── jobs/          tarefas agendadas (vazio)
│   ├── tests/             unit/ · integration/
│   └── .env.example
├── docs/ARQUITETURA.md
└── vercel.json
```
