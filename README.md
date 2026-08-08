# Ephemera

Ephemera é um serviço simples, construído em **NestJS**, que recebe webhooks do GitHub e sobe automaticamente um ambiente de preview local para Pull Requests que serão mergeados na branch `homolog`. O objetivo é permitir que o time de QA teste o conteúdo de um PR **antes** ele ser integrado, sem precisar fazer isso manualmente.

## Como funciona

1. O GitHub envia um webhook (`pull_request`) sempre que um PR é aberto, atualizado ou fechado.
2. O Ephemera recebe esse payload, valida a assinatura e identifica:
   - a branch de origem do PR (`pull_request.head.ref`)
   - a branch de destino (`pull_request.base.ref`)
3. Se a branch de destino for `homolog`, o Ephemera:
   - faz o clone (ou fetch, se já existir localmente) do repositório na branch informada
   - instala as dependências
   - sobe o projeto em modo de desenvolvimento
4. A QA acessa o ambiente rodando localmente para validar o que será integrado à `homolog`.
5. Quando o PR é fechado ou mergeado, o Ephemera derruba o ambiente correspondente.

A ideia central é manter o fluxo **o mais simples possível**: sem orquestração complexa, sem múltiplos ambientes isolados por container — apenas clone, instala, roda.

## Fluxo do webhook

```
GitHub (PR opened/synchronize/closed)
        │
        ▼
POST /webhooks  (GithubWebhookController)
        │
        ▼
GithubWebhookService
        │
        ├── valida assinatura (x-hub-signature-256)
        ├── filtra: pull_request.base.ref === 'homolog'
        │
        ▼
   PreviewEnvironmentService (em desenvolvimento)
        │
        ├── opened / synchronize → clone/fetch + checkout da branch + start dev
        └── closed               → para o processo do ambiente
```

## Estrutura básica do projeto

```
src/
├── webhook/
│   ├── controllers/
│   │   └── github-webhook.controller.ts
│   ├── services/
│   │   └── github-webhook.service.ts
│   └── types/
│       └── github-pull-request-webhook-payload.type.ts
├── app.module.ts
└── main.ts
```

## Endpoint principal

**`POST /webhooks`**

Recebe o payload de eventos `pull_request` do GitHub.

Headers esperados:

| Header                | Descrição                                               |
| --------------------- | ------------------------------------------------------- |
| `X-GitHub-Event`      | Tipo do evento (`pull_request`, `ping`, etc.)           |
| `X-Hub-Signature-256` | Assinatura HMAC do payload, usada para validar a origem |
| `X-GitHub-Delivery`   | UUID único da entrega (útil para logs)                  |

Body: payload padrão de `pull_request` enviado pelo GitHub (ver `github-pull-request-webhook-payload.type.ts`).

## Ações tratadas

| `action` do PR | Comportamento do Ephemera                                                |
| -------------- | ------------------------------------------------------------------------ |
| `opened`       | Clona a branch e sobe o projeto em dev                                   |
| `synchronize`  | Atualiza (pull) a branch já clonada e reinicia o processo, se necessário |
| `closed`       | Encerra o processo do ambiente de preview                                |

Apenas PRs com `base.ref === 'homolog'` são processados; os demais são ignorados.

## Como rodar localmente

```bash
# instalar dependências
yarn install

# subir em modo dev
yarn run start:dev
```

Configure um túnel (ex: `ngrok`, `cloudflared`) apontando para a porta do Ephemera e registre a URL pública como webhook no repositório do GitHub, selecionando o evento `Pull requests`.

## Variáveis de ambiente

```env
PORT=3000
GITHUB_WEBHOOK_SECRET=seu_secret_aqui
BASE_BRANCH=homolog
REPOSITORIES_PATH=/caminho/onde/os/clones/serao/armazenados
```

## Como rodar os testes

```bash
yarn test         # unitários
yarn test:watch   # modo watch
yarn test:cov     # com cobertura
```

## Roadmap / próximos passos

- [ ] Validação de assinatura HMAC do webhook
- [ ] Tratamento por `action` (`opened`, `synchronize`, `closed`)
- [ ] Operações git (clone, fetch, checkout da branch)
- [ ] Criação do `PreviewEnvironmentService` (extrair lógica do `GithubWebhookService`)
- [ ] Suporte a múltiplos PRs simultâneos (um processo/porta por PR)
- [ ] Uso das variáveis de ambiente (`ConfigService`)
- [ ] Parar processo do ambiente quando PR é fechado
- [ ] Rotina de limpeza de ambientes órfãos (PRs fechados sem webhook processado)
- [ ] Logs estruturados por PR para facilitar debug

## Filosofia do projeto

Ephemera não tenta ser uma plataforma completa de preview environments (sem Docker Compose por PR, sem roteamento dinâmico por enquanto). A proposta é resolver o problema real — QA conseguir testar o que vai para `homolog` sem depender de deploy manual — da forma mais direta possível, evoluindo a complexidade apenas quando necessário.