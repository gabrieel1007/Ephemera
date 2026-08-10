# Propósito

Ephemera existe para resolver um problema concreto: **dar ao time de QA a chance de testar o conteúdo de um Pull Request antes de ele ser mergeado em `homolog`**, sem precisar esperar um deploy manual nem montar ambiente na unha.

## O problema real

Hoje (sem o Ephemera), o fluxo é:

1. Dev abre um PR contra `homolog`.
2. QA precisa esperar alguém mergear + fazer deploy manual.
3. Só aí QA consegue validar o que vai subir.
4. Se algo estiver errado, ciclo reaberto (rollback, novo PR, novo deploy).

Esse ciclo custa tempo e bloqueia QA atrás de deploys manuais.

## O que o Ephemera faz

Recebe webhooks do GitHub no momento que um PR é aberto/sincronizado contra `homolog`, e provisiona o ambiente local para QA testar imediatamente:

1. Identifica a branch de origem (`head.ref`) e o repositório (`repository.name`).
2. Garante que o código do projeto está presente localmente (clona se necessário).
3. **(futuro)** Faz checkout na branch do PR, instala dependências e sobe o dev server.
4. Quando o PR é fechado, derruba o ambiente.

QA aponta o navegador para a porta/URL do ambiente e valida o que vai entrar em `homolog` antes do merge.

## O que o Ephemera **não** tenta ser

- Não é uma plataforma completa de preview environments (sem Docker Compose por PR, sem roteamento dinâmico por subdomínio, sem isolamento por container).
- Não substitui um CI/CD nem um GitHub Actions sofisticado.
- Não serve múltiplos times/organizações — é um serviço local, single-tenant, pensado para rodar na máquina de QA (ou num host de QA).

## Filosofia

> **O mais simples possível.** Sem orquestração complexa, sem múltiplos ambientes isolados por container — apenas clone, instala, roda. A complexidade evolui só quando necessária.

Isso significa que muitas decisões foram deliberadamente adiadas:

- **Validação HMAC**: o header `x-hub-signature-256` é aceito mas ignorado. Pendente.
- **Filtro por `action`**: hoje clona em qualquer PR aberto contra `homolog`, sem distinguir `opened`/`synchronize`/`closed`. Pendente.
- **`BASE_BRANCH` configurável**: `'homolog'` está hardcoded no service. Pendente.
- **`REPOSITORIES_PATH` configurável**: `dirname(process.cwd())` é calculado dinamicamente. Pendente.

Cada um desses pontos vira problema de verdade só quando o uso real os expõe. Até lá, deferred.

## Quem se beneficia

| Persona     | Ganho                                                              |
| ----------- | ------------------------------------------------------------------ |
| **QA**      | Pode testar PRs sem esperar deploy. Menos retrabalho.              |
| **Dev**     | Feedback mais rápido. Sabe antes do merge se algo quebrou QA.     |
| **Time**    | Menos deploys manuais. Menos rollback. Mais confiança no merge.    |
