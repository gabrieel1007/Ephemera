# Visão geral

Este documento dá o panorama da arquitetura: módulos, camadas, como eles se conectam e por que essa forma foi escolhida. Para detalhes linha-a-linha de cada arquivo, consulte [`AGENTS.md`](../AGENTS.md).

## Diagrama de módulos

```
┌──────────────────────────────────────────────────────────────────┐
│                          AppModule                                │
│  imports:  ConfigModule (global), ProcessModule, WebhookModule    │
│  (sem providers/controllers próprios — tudo vem dos módulos)      │
└────────────┬─────────────────────────────────┬────────────────────┘
             │                                 │
             ▼                                 ▼
   ┌────────────────────┐             ┌────────────────────┐
   │ ProcessModule      │             │ WebhookModule      │
   │  imports: —        │             │  imports:          │
   │  services:         │  exports    │   ProcessModule    │
   │   - ListProjects   │ ──────────▶ │  services:         │
   │   - InstallProject │             │   - GithubWebhook  │
   │  exports: [ambos]  │             │  controllers:      │
   └────────────────────┘             │   - GithubWebhook  │
                                      │  exports:          │
                                      │   [GithubWebhook]  │
                                      └────────────────────┘
```

`AppModule` é deliberadamente fino — só importa módulos. Toda lógica mora dentro dos módulos de feature.

## Princípios

### 1. Modular por feature, não por camada técnica

Não usamos `src/controllers/`, `src/services/`, `src/repositories/`. Usamos `src/<feature>/<papel>/`. Razão: o que muda junto fica junto.

- `webhook/` mudou? Tudo que é de webhook está ali dentro.
- `process/` mudou? Tudo que mexe com terminal está ali dentro.

Uma camada técnica global incentivaria editar 5 pastas pra cada feature nova.

### 2. Sem Clean Architecture

Não há `domain/`, `entities/`, `use-cases/`, `repositories/` — não temos persistência, não temos domínio rico. Clean Architecture seria over-engineering pra um serviço desse porte.

Onde a complexidade **deveria** aparecer (e vai):

- Validação HMAC com comparação timing-safe → fica no service.
- Múltiplos ambientes simultâneos (1 processo/porta por PR) → provavelmente merece um `PreviewEnvironmentService` próprio num módulo `preview-environment/`.
- Logs estruturados por PR → provavelmente um `LoggerService` em `shared/`.

### 3. Camadas dentro de cada feature

```
controllers/  →  services/  →  shared/ (cross-cutting: console, fs, child_process, env)
     ↓               ↓
  HTTP/DTOs      regras de negócio
```

- **Controller**: só parseia HTTP e delega. Zero lógica de negócio.
- **Service de feature**: orquestra outros services, valida regras, decide o que fazer.
- **Service especialista** (em `process/`): faz **uma** coisa com efeito colateral real (lê diretório, executa comando, etc.).

### 4. `process/` é compartilhado por design

Centraliza tudo que **interage com terminal / SO**:

- hoje: `git clone` (em `InstallProjectService`), leitura de diretório (em `ListProjectsService`);
- amanhã: `npm install`, `yarn dev`, `kill`, etc.

Esses serviços têm efeito colateral real e merecem um lugar próprio pra mockar consistentemente nos testes.

### 5. Injeção de dependência explícita

- Services sem dependência: `vi.spyOn(console.log)` para silenciar logs + mocks de `fs`/`child_process` via `vi.mock`.
- Services com dependência (ex: `GithubWebhookService`): mocks manuais via `{ method: vi.fn() }` castados para o tipo.
- E2e de controller: `Test.createTestingModule` do `@nestjs/testing` + `supertest`.

Não há container de DI customizado nem service locator — só o que o NestJS já oferece.

## Decisões deliberadas (e débitos)

| Decisão                                      | Por quê                                          | Trade-off                                          |
| -------------------------------------------- | ------------------------------------------------ | -------------------------------------------------- |
| `ProcessModule` separado                     | Centraliza I/O de terminal, facilita mock        | Um módulo a mais pra quem só quer adicionar service |
| `WebhookModule` próprio (não inline em App)  | Simetria, encapsula controllers                  | Mais um arquivo pra manter                         |
| Barrel `services/index.ts` por feature       | Adicionar service = 1 linha, não 2               | Indireção leve                                     |
| `dirname(process.cwd())` como base path      | Funciona em dev sem env var                      | Frágil em deploy; `REPOSITORIES_PATH` é roadmap    |
| `'homolog'` hardcoded no service             | Único valor usado hoje                           | Roadmap: ler do `ConfigService`                     |
| `signature` aceita mas não valida           | `req.rawBody` já é capturado pelo `main.ts`      | Risco de segurança até implementar HMAC            |
| Sem `repositories/`/`entities/`              | Não há persistência                              | Quando precisar de DB, repensar                    |

## Onde olhar para entender mais

- [`structure.md`](./structure.md) — árvore de pastas e o que cada arquivo faz.
- [`flux.md`](./flux.md) — fluxo completo de um webhook, do boot ao clone.
- [`AGENTS.md`](../AGENTS.md) — referência técnica completa (envs, testes, comandos, débitos).
