# Ephemera

Serviço NestJS que recebe webhooks do GitHub e prepara um ambiente de preview local para Pull Requests cuja branch de destino é `homolog`. O time de QA consegue testar o conteúdo de um PR **antes** dele ser mergeado, sem deploy manual.

Sem Docker por PR, sem orquestração complexa — apenas clone, instala, roda. A complexidade evolui só quando necessário.

## Como funciona

1. GitHub envia `POST /webhooks` com evento `pull_request`.
2. O controller filtra por `x-github-event: pull_request`. Outros eventos retornam `{ message: 'Evento <X> recebido, mas não será processado.' }`.
3. O service valida o payload (`base.ref === 'homolog'`, `head.ref` e `repository.name` presentes).
4. Lista os projetos locais (no `dirname(process.cwd())`) via `ListProjectsService`.
5. Se o projeto do PR não estiver na lista, `InstallProjectService` executa `git clone <GIT_REPO_URL>/<projectName>.git` no `parentDir`.

## Endpoint

**`POST /webhooks`**

| Header                | Descrição                                                                  |
| --------------------- | -------------------------------------------------------------------------- |
| `X-GitHub-Event`      | Tipo do evento. Apenas `pull_request` é processado.                        |
| `X-Hub-Signature-256` | Assinatura HMAC. **Hoje é aceita mas não validada.**                      |
| `X-GitHub-Delivery`   | UUID da entrega (não usado).                                              |

Body: payload padrão de `pull_request` do GitHub.

Respostas:

| Status | Quando                                       | Body                                                                  |
| ------ | -------------------------------------------- | --------------------------------------------------------------------- |
| 201    | Evento ≠ `pull_request`                      | `{ message: "Evento <event> recebido, mas não será processado." }`   |
| 201    | `pull_request` válido                        | `{ received: true, projects: string[] \| null }`                     |
| 400    | `pull_request` inválido                      | `{ statusCode: 400, message: string, error: "Bad Request" }`          |

## Variáveis de ambiente

| Nome             | Obrigatório | Default              | Descrição                                                                                          |
| ---------------- | ----------- | -------------------- | -------------------------------------------------------------------------------------------------- |
| `PORT`           | não         | `3000`               | Porta HTTP do servidor.                                                                            |
| `GIT_REPO_URL`   | **sim**     | —                    | URL base do git (HTTPS ou SSH). O nome do projeto é anexado: `${GIT_REPO_URL}/${name}.git`. Se ausente, a aplicação **falha no boot**. |

## Como rodar

```bash
# instalar deps
yarn install

# configurar .env (cp env.example .env e preencher)
yarn run start:dev
```

Sem túnel público o GitHub não consegue entregar webhooks para a máquina local — use `ngrok` ou `cloudflared` apontando para a porta do Ephemera e registre a URL como webhook no GitHub (evento "Pull requests").

Para testar com Docker (imagem de produção):

```bash
docker compose up --build
```

## Testes

```bash
yarn test          # roda uma vez
yarn test:watch    # watch mode
yarn test:cov      # com cobertura v8
```

Stack: Vitest + `@nestjs/testing` + supertest. Testes unitários em `test/**/unit/`, e2e em `test/**/e2e/`. Toda I/O (fs, child_process, env, services vizinhos) é mockada.