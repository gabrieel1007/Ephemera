# Estrutura

Árvore do projeto e o que cada parte faz. Para convenções (naming, testes, mocks), veja a seção correspondente em [`AGENTS.md`](../AGENTS.md).

## Árvore

```
ephemera/
├── src/
│   ├── main.ts                          # bootstrap do NestJS
│   ├── app.module.ts                    # módulo raiz (só importa outros)
│   │
│   ├── process/                         # módulo compartilhado: I/O de terminal
│   │   ├── process.module.ts            # providers = barrel, exports = barrel
│   │   └── services/
│   │       ├── index.ts                 # barrel: processServices = [...]
│   │       ├── install-project.service.ts   # git clone via execSync
│   │       └── list-projects.service.ts     # readdirSync do parent dir
│   │
│   └── webhook/                         # feature: webhook do GitHub
│       ├── webhook.module.ts            # importa ProcessModule
│       ├── controllers/
│       │   └── github-webhook.controller.ts   # POST /webhooks
│       ├── services/
│       │   ├── index.ts                 # barrel: webhookServices = [GithubWebhookService]
│       │   └── github-webhook.service.ts     # valida payload + orquestra
│       └── types/
│           └── github-pull-request-webhook-payload.type.ts   # só tipos
│
├── test/                                # testes (espelha src/)
│   ├── process/services/unit/
│   │   ├── install-project.service.test.ts
│   │   └── list-projects.service.test.ts
│   └── webhook/
│       ├── controllers/e2e/
│       │   └── github-webhook.controller.e2e.test.ts
│       └── services/unit/
│           └── github-webhook.service.test.ts
│
├── docs/                                # documentação profunda
│   ├── purpose.md
│   ├── vision-general.md
│   ├── structure.md                     # este arquivo
│   └── flux.md
│
├── Dockerfile                           # build multi-stage de produção
├── docker-compose.yml                   # docker compose up --build
├── eslint.config.mjs                    # flat config (ESLint 9)
├── nest-cli.json
├── tsconfig.json
├── tsconfig.build.json                  # exclui test/ do build
├── package.json
├── yarn.lock
├── .dockerignore
├── .gitignore
├── .prettierrc
├── env.example                          # template de .env (vazio hoje)
├── README.md                            # onboarding rápido
└── AGENTS.md                            # referência técnica completa
```

## Responsabilidades por arquivo

### `src/main.ts`

Bootstrap do NestJS. Pontos críticos:

- `NestFactory.create(AppModule, { bodyParser: false })` — desabilita o body parser padrão.
- `express.json({ verify: (req, res, buf) => { req.rawBody = buf } })` — captura o buffer cru pra validação HMAC futura.
- `app.listen(process.env.PORT ?? 3000)`.
- `bootstrap()` é chamado sem await — gera warning de lint conhecido (roadmap).

### `src/app.module.ts`

```ts
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ProcessModule,
    WebhookModule,
  ],
})
```

Zero providers/controllers próprios. Só importa.

### `src/process/`

Módulo **compartilhado** entre features. Tudo que interage com terminal vive aqui.

- **`process.module.ts`** — `providers: processServices, exports: processServices`.
- **`services/index.ts`** — barrel. Adicionar novo service = adicionar à lista.
- **`install-project.service.ts`** — clona projeto via `git clone`. Valida `GIT_REPO_URL` no `onModuleInit` (falha o boot se ausente).
- **`list-projects.service.ts`** — lê `dirname(process.cwd())` com `readdirSync`, retorna diretórios irmãos (excluindo o próprio Ephemera).

### `src/webhook/`

Feature que consome `process/` via `imports: [ProcessModule]`.

- **`webhook.module.ts`** — registra providers (`webhookServices`) e controller (`GithubWebhookController`).
- **`services/index.ts`** — barrel: `webhookServices = [GithubWebhookService]`.
- **`services/github-webhook.service.ts`** — valida payload (3 regras) e orquestra listagem/instalação. Retorna `{ received, projects }`.
- **`controllers/github-webhook.controller.ts`** — `POST /webhooks`. Filtra por `x-github-event`. Extrai `x-hub-signature-256` mas não valida (placeholder).
- **`types/github-pull-request-webhook-payload.type.ts`** — apenas tipos (sem runtime): `GithubPullRequestAction`, `GithubUser`, `GithubRepository`, `GithubBranchRef`, `GithubPullRequest`, `GithubPullRequestWebhookPayload`.

### `test/`

Espelha `src/`. Sufixo `.test.ts`. Subpasta `unit/` ou `e2e/`. Toda I/O é mockada — nenhum teste toca filesystem, rede, env real ou git real.

- **`test/process/services/unit/install-project.service.test.ts`** — 7 testes (onModuleInit + install).
- **`test/process/services/unit/list-projects.service.test.ts`** — 6 testes.
- **`test/webhook/services/unit/github-webhook.service.test.ts`** — 6 testes.
- **`test/webhook/controllers/e2e/github-webhook.controller.e2e.test.ts`** — 5 testes (cobre o filtro por event header).

**Total: 24 testes passando.**

### `docs/`

Documentação profunda (você está aqui). Cada arquivo foca em um aspecto:

- `purpose.md` — por que o projeto existe, pra quem, o que não é.
- `vision-general.md` — arquitetura, decisões, trade-offs.
- `structure.md` — este arquivo: árvore e responsabilidades.
- `flux.md` — fluxo completo de execução.

### Configs na raiz

| Arquivo                  | Função                                                                       |
| ------------------------ | ---------------------------------------------------------------------------- |
| `Dockerfile`             | Build multi-stage de produção (`node:24-alpine`, ~150MB final).               |
| `docker-compose.yml`     | Sobe o container com `.env`, bind-mount `./projects` e `working_dir` ajustado. |
| `.dockerignore`          | Exclui `node_modules`, `dist`, `test`, `.env`, `.git`, etc.                   |
| `eslint.config.mjs`      | Flat config ESLint 9 + `typescript-eslint` (type-checked) + Prettier.         |
| `.prettierrc`            | `singleQuote: true`, `trailingComma: "all"`.                                 |
| `nest-cli.json`          | `sourceRoot: "src"`, `deleteOutDir: true`.                                   |
| `tsconfig.json`          | `nodenext`, `target: ES2023`, decorators ligados, `strictNullChecks`.        |
| `tsconfig.build.json`    | Exclui `test/` e `**/*.spec.ts` do build de produção.                         |
| `package.json`           | Scripts, deps, config do Vitest (`include: src/**/*.spec.ts, test/**/*.test.ts`). |
| `env.example`            | Template de `.env` (vazio — adicionar chaves conforme aparecem).             |
