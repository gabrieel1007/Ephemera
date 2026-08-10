# Fluxos

Os fluxos end-to-end do Ephemera: do boot da aplicação até o clone de um projeto. Para o contrato HTTP (headers, payloads, respostas), veja [`README.md`](../README.md#endpoint).

## Índice

- [Boot da aplicação](#1-boot-da-aplicação)
- [Webhook `pull_request` (happy path)](#2-webhook-pull_request-happy-path)
- [Webhook com evento diferente de `pull_request`](#3-webhook-com-evento-diferente-de-pull_request)
- [Webhook `pull_request` com payload inválido](#4-webhook-pull_request-com-payload-inválido)
- [Comportamento do `ensureProjectExists`](#5-comportamento-do-ensureprojectexists)
- [Cenário de erro: `GIT_REPO_URL` ausente](#6-cenário-de-erro-git_repo_url-ausente)

---

## 1. Boot da aplicação

```
yarn run start:dev
  │
  ▼
nest start --watch
  │
  ▼
AppModule carregado
  │
  ├─ ConfigModule (global): carrega .env
  │
  ├─ ProcessModule
  │   ├─ ListProjectsService       (sem dependência)
  │   └─ InstallProjectService     (OnModuleInit)
  │        └─ onModuleInit(): process.env.GIT_REPO_URL setado?
  │           ├─ sim → segue
  │           └─ não → throw → app NÃO sobe
  │
  └─ WebhookModule
      ├─ imports: [ProcessModule]
      ├─ GithubWebhookService      (injeta ListProjectsService + InstallProjectService)
      └─ GithubWebhookController
  │
  ▼
NestFactory.create(AppModule)
  │
  ▼
express.json({ verify }) middleware    ← captura rawBody
  │
  ▼
app.listen(process.env.PORT ?? 3000)
```

**Pontos críticos:**

- Sem `GIT_REPO_URL`, o boot **falha** com `Error('GIT_REPO_URL não definida nas variáveis de ambiente')`. Falha cedo = falha óbvia.
- O middleware `express.json` captura `req.rawBody` (buffer cru), necessário pra validação HMAC futura. Hoje esse campo existe mas não é usado.

---

## 2. Webhook `pull_request` (happy path)

```
GitHub
  │
  │  POST /webhooks
  │  Headers:
  │    x-github-event: pull_request
  │    x-hub-signature-256: sha256=...  (ignorado hoje)
  │  Body:
  │    {
  │      action: 'opened',
  │      pull_request: { base: { ref: 'homolog' }, head: { ref: 'feature-x' }, ... },
  │      repository: { name: 'my-app', ... },
  │      ...
  │    }
  ▼
GithubWebhookController.handle
  │
  │ event === 'pull_request' ✓
  │ delega para service
  ▼
GithubWebhookService.execute(body)
  │
  │ validate payload
  │ ├─ base.ref === 'homolog'                          ✓
  │ ├─ head.ref presente                              ✓
  │ └─ repository.name presente                       ✓
  │
  │ projects = listProjectsService.execute()
  │   └─ readdirSync(dirname(cwd), { withFileTypes: true })
  │   └─ filtra: isDirectory() && name !== 'ephemera'
  │   └─ retorna string[] ou null
  │
  │ ensureProjectExists(name, projects)
  │   ├─ projects === null           → install(name)
  │   ├─ !projects.includes(name)    → install(name)
  │   └─ projects.includes(name)     → no-op
  │
  │ return { received: true, projects }
  ▼
HTTP 201 { received: true, projects }
```

**Quando `install(name)` é chamado:**

```
InstallProjectService.install('my-app')
  │
  │ repoUrl = GIT_REPO_URL.replace(/\/$/, '') + '/my-app.git'
  │ targetPath = dirname(process.cwd()) + '/my-app'
  │
  ▼
execSync(`git clone ${repoUrl} ${targetPath}`, { stdio: 'inherit' })
  │
  ▼
clones para ./projects/my-app (no host)
```

---

## 3. Webhook com evento diferente de `pull_request`

```
GitHub
  │
  │  POST /webhooks
  │  Headers: x-github-event: ping | push | ...
  ▼
GithubWebhookController.handle
  │
  │ event != 'pull_request'  (usa !=, então undefined também cai aqui)
  │ return { message: 'Evento <event> recebido, mas não será processado.' }
  │
  ▼
HTTP 201 { message: 'Evento ping recebido, mas não será processado.' }
```

**Service NÃO é chamado.** Sem validação, sem listagem, sem clone.

Caso especial: se o header `x-github-event` for **omitido**, `event === undefined`. A comparação `undefined != 'pull_request'` é `true`, então cai nesse mesmo fluxo.

---

## 4. Webhook `pull_request` com payload inválido

O controller delega pro service em qualquer evento `pull_request`. O service valida 3 regras e lança `BadRequestException` na primeira que falhar.

### 4a. `base.ref !== 'homolog'`

```
POST /webhooks
  x-github-event: pull_request
  body.pull_request.base.ref = 'main'
  │
  ▼
GithubWebhookService.execute
  │ base.ref !== 'homolog'  ✗
  │ throw BadRequestException('Somente PRs para branch homolog')
  ▼
HTTP 400 { statusCode: 400, message: 'Somente PRs para branch homolog', error: 'Bad Request' }
```

### 4b. `head.ref` vazio

```
POST /webhooks
  body.pull_request.head.ref = ''
  │
  ▼
GithubWebhookService.execute
  │ base.ref === 'homolog'  ✓ (passa)
  │ !head.ref               ✗ (string vazia é falsy)
  │ throw BadRequestException('Sem a branch que o PR foi feito')
  ▼
HTTP 400 { statusCode: 400, message: 'Sem a branch que o PR foi feito', error: 'Bad Request' }
```

### 4c. `repository.name` vazio

```
POST /webhooks
  body.repository.name = ''
  │
  ▼
GithubWebhookService.execute
  │ base.ref === 'homolog'   ✓
  │ head.ref presente        ✓
  │ !repository.name         ✗
  │ throw BadRequestException('Nome do projeto não encontrado no payload')
  ▼
HTTP 400 { statusCode: 400, message: 'Nome do projeto não encontrado no payload', error: 'Bad Request' }
```

---

## 5. Comportamento do `ensureProjectExists`

Dado um projeto `my-app`, com `listProjectsService.execute()` retornando:

| `projects`                          | Ação                                              |
| ----------------------------------- | ------------------------------------------------- |
| `null` (lista vazia)                | `installProjectService.install('my-app')`        |
| `[]` (impossível hoje, mas defensivo) | `installProjectService.install('my-app')`        |
| `['other-project']` (sem `my-app`)  | `installProjectService.install('my-app')`        |
| `['my-app', 'other-project']`       | **no-op** — projeto já está local                 |

**Observação:** o branch atual chama `install` mesmo quando `projects === null`, assumindo que `null` significa "nada clonado ainda". Esse comportamento é documentado e testado em `test/webhook/services/unit/github-webhook.service.test.ts`.

---

## 6. Cenário de erro: `GIT_REPO_URL` ausente

```
yarn run start:dev
  │
  ▼
ProcessModule instancia InstallProjectService
  │
  │ onModuleInit()
  │   if (!process.env.GIT_REPO_URL) throw ...
  │   'GIT_REPO_URL não definida nas variáveis de ambiente'
  │
  ▼
NestJS captura o erro
  │
  ▼
Boot abortado. Container/process morre com stack trace.
```

A intenção é **falhar cedo** — sem `GIT_REPO_URL` o serviço não pode clonar nada, então não há razão pra subir.

Esse comportamento está coberto em `test/process/services/unit/install-project.service.test.ts` (caso "should throw when GIT_REPO_URL is not set").
