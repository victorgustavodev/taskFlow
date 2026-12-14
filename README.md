# TaskFlow — Gerenciador de tarefas

Projeto desenvolvido para a cadeira de Administração Avançada de Sistemas Operacionais - IFPE 2026.2

O TaskFlow centraliza o trabalho de uma equipe em quadros Kanban por projeto. A proposta é acompanhar tarefas por prioridade, prazo e status e adicionar colaboradores pelo e-mail. A versão atual entrega a tela inicial e a verificação de conexão com o banco. [Planejamento do projeto](docs/planejamento.md)

## 2. Equipe

| Integrante     | Responsabilidade registrada |
| -------------- | --------------------------- |
| Victor Gustavo | Full-Stack + UI/UX + DevOps |
| Izabelle Alves | Full-Stack + UI/UX + DevOps |

## 3. Endereços em HTTPS

| Serviço   | Endereço                               |
| --------- | -------------------------------------- |
| Aplicação | URL HTTPS de produção a confirmar      |
| Grafana   | Endereço e forma de acesso a confirmar |

## 4. Arquitetura

O diagrama representa a arquitetura planejada para produção. Em desenvolvimento, o Vite serve o frontend e encaminha `/api` diretamente ao Express.

```mermaid
flowchart LR
    browser["Navegador"]
    subgraph compose ["VPS Ubuntu · Docker Compose"]
        nginx["Nginx"]
        frontend["Frontend React + Vite"]
        backend["API Express + Prisma"]
        postgres[("PostgreSQL")]
        volume[("Volume persistente")]
        prometheus["Prometheus"]
        grafana["Grafana"]
    end
    browser -->|"HTTPS :443"| nginx
    nginx -->|"/"| frontend
    nginx -->|"/api"| backend
    backend -->|"SQL"| postgres
    postgres -->|"Armazena dados"| volume
    prometheus -.->|"Coleta métricas"| backend
    grafana -->|"Consulta métricas"| prometheus
```

| Serviço    | Função                                                                                |
| ---------- | ------------------------------------------------------------------------------------- |
| Nginx      | Recebe o tráfego público, termina TLS, serve o frontend e encaminha as chamadas à API |
| Frontend   | Renderiza a interface e chama a API na mesma origem                                   |
| Backend    | Expõe a API HTTP e consulta o PostgreSQL via Prisma                                   |
| PostgreSQL | Armazena dados em volume persistente                                                  |
| Prometheus | Coleta e armazena séries de métricas                                                  |
| Grafana    | Consulta o Prometheus e exibe painéis                                                 |

## 5. Tecnologias e versões

As dependências da aplicação estão fixadas no [lockfile](package-lock.json).

| Tecnologia                                           | Versão ou referência                                                  |
| ---------------------------------------------------- | --------------------------------------------------------------------- |
| JavaScript e TypeScript                              | Módulos ES, alvo ES2022 e TypeScript 5.9.3                            |
| Node.js e npm                                        | Node.js 24.x. Ambiente consultado com Node.js 24.18.0 e npm 11.16.0   |
| React e React DOM                                    | 19.3.1                                                                |
| Vite                                                 | 8.4.2                                                                 |
| Tailwind CSS                                         | 4.3.5                                                                 |
| ReUI e Base UI                                       | Badge versionado no repositório, registro `base-nova` e Base UI 1.9.0 |
| Express                                              | 5.3.0                                                                 |
| Prisma ORM e adaptador PostgreSQL                    | 7.10.1                                                                |
| Driver PostgreSQL (`pg`)                             | 8.23.1                                                                |
| PostgreSQL                                           | 17 como referência para desenvolvimento. Versão de produção a definir |
| ESLint                                               | 10.16.0                                                               |
| Ubuntu, Docker, Compose, Nginx, Prometheus e Grafana | Versões da infraestrutura a definir                                   |
| Imagens base                                         | Tags e digests a definir nos Dockerfiles e no Compose                 |
| GitHub Actions, GHCR e Let's Encrypt                 | Serviços previstos. Revisões das actions e cliente ACME a definir     |

## 6. Pré-requisitos

| Ferramenta            | Quando usar                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Git                   | Clonar o repositório. [Instalação do Git](https://git-scm.com/install/)                                                                          |
| Node.js 24 e npm      | Instalar as dependências e executar a aplicação. Selecione a versão 24. [Instalação do Node.js](https://nodejs.org/en/download)                  |
| PostgreSQL com `psql` | Rodar o banco local. Inclua o `psql` no PATH e mantenha o serviço ativo. [Instalação do PostgreSQL](https://www.postgresql.org/download/)        |
| WSL2                  | Usar Linux no Windows. É opcional para as instruções nativas abaixo. [Instalação do WSL2](https://learn.microsoft.com/en-us/windows/wsl/install) |
| Docker e Compose v2   | Executar a infraestrutura planejada. O Docker Desktop inclui Compose. [Instalação do Docker Compose](https://docs.docker.com/compose/install/)   |

## 7. Como rodar em desenvolvimento

1. Clone o repositório e instale as dependências na raiz.

   ```sh
   git clone https://github.com/victorgustavodev/taskFlow.git
   cd taskFlow
   npm ci
   ```

   No PowerShell, use `npm.cmd` no lugar de `npm` se a execução de scripts estiver bloqueada.

2. Com o PostgreSQL ativo, abra o `psql` com o usuário administrativo do banco. O exemplo usa `postgres`.

   ```sh
   psql -h localhost -U postgres -d postgres
   ```

   Execute os comandos abaixo dentro do `psql`. Ao executar `\password`, digite a senha local nos dois prompts e guarde-a para o `.env`.

   ```sql
   CREATE ROLE taskflow LOGIN;
   \password taskflow
   CREATE DATABASE taskflow OWNER taskflow;
   \q
   ```

3. Copie e configure o `.env` conforme a próxima seção. Em seguida, aplique as migrações disponíveis e inicie os dois serviços.

   ```sh
   npm run db:deploy
   npm run dev
   ```

   O schema inclui usuários, sessões, projetos, membros e tarefas. O Vite anuncia a porta `5173` e o Express usa a porta `3000` por padrão.

4. Abra [a tela inicial](http://localhost:5173). Com o banco acessível, ela mostra **API e banco conectados**. [A rota de saúde pelo proxy](http://localhost:5173/api/health) retorna HTTP 200 com `{"status":"ok","database":"up"}`. Quando a consulta falha, a rota retorna HTTP 503.

Para encerrar os processos locais, pressione `Ctrl+C` no terminal do `npm run dev`.

## 8. Variáveis de ambiente

Na raiz do repositório, copie o [arquivo de exemplo](backend/.env.example).

**Bash, Linux, macOS ou WSL2**

```sh
cp backend/.env.example backend/.env
```

**PowerShell**

```powershell
Copy-Item backend/.env.example backend/.env
```

Edite `DATABASE_URL` em `backend/.env` com a senha definida no `psql`. Codifique caracteres reservados da senha para uso em URL. O Git ignora os arquivos de ambiente locais.

| Variável           | Arquivo               | Função                            | Exemplo ilustrativo                                                                  |
| ------------------ | --------------------- | --------------------------------- | ------------------------------------------------------------------------------------ |
| `DATABASE_URL`     | `backend/.env`        | Conexão do Prisma                 | `postgresql://taskflow:SENHA_LOCAL_CODIFICADA@localhost:5432/taskflow?schema=public` |
| `HOST`             | `backend/.env`        | Interface em que a API escuta     | `localhost`                                                                          |
| `PORT`             | `backend/.env`        | Porta do Express                  | `3000`                                                                               |
| `API_PROXY_TARGET` | `frontend/.env.local` | Destino opcional do proxy do Vite | `http://localhost:3000`                                                              |

Se alterar a porta ou o endereço do backend, ajuste `API_PROXY_TARGET` e reinicie o Vite.

## 9. Como rodar em produção

Com o banco configurado, estes comandos geram os estáticos em `frontend/dist`, aplicam as migrações versionadas e iniciam o Express compilado.

```sh
npm ci
npm run build
npm run db:deploy
npm run start -w backend
```

Na arquitetura planejada, o Nginx serve os estáticos e encaminha a API. Os serviços usam imagens do GHCR e o banco mantém armazenamento persistente. Após a configuração do Compose na VPS, a atualização prevista executará `docker compose pull` e `docker compose up -d`. Os arquivos de produção ainda estão pendentes.

## 10. Pipeline de CI/CD

Fluxo previsto para o GitHub Actions. Os workflows ainda estão pendentes.

| Etapa              | Disparo                           | Ação                                                                    |
| ------------------ | --------------------------------- | ----------------------------------------------------------------------- |
| Validação e testes | Pull request aberto ou atualizado | Executar `npm ci`, lint e testes                                        |
| Build              | Pull request após validação       | Gerar imagens de frontend e backend                                     |
| Integração         | Pull request após build           | Subir os serviços e verificar a comunicação entre as camadas            |
| Push               | Após aprovação e merge na `main`  | Publicar imagens versionadas no GHCR                                    |
| Deploy             | Após publicação das imagens       | Atualizar serviços na VPS e aplicar migrações quando houver             |
| Teste pós-deploy   | Após atualização                  | Verificar HTTPS, a página inicial e `/api/health` no ambiente publicado |

## 11. Testes

```sh
npm ci
npm run check
```

Os [testes HTTP](backend/test/health.test.ts) iniciam o Express em uma porta livre e simulam o resultado da consulta ao banco. Verificam HTTP 200 e 503, o corpo das duas respostas e o cabeçalho de cache da resposta de sucesso. Rodam sem Docker e sem um servidor PostgreSQL externo. Para verificar lint e compilação, execute `npm run lint` e `npm run build`.

O teste de aceite [de integração](backend/test/integration.test.ts) inicia a API em memória e cria três contas. Ele confirma a criação do projeto pelo proprietário, a inclusão do membro, a criação e movimentação da tarefa pelo membro e a recusa de acesso da terceira conta. O comando `npm run check` executa lint, build e todos os testes, concentrando a validação usada em pull requests.

### API de tarefas

As rotas exigem o cookie de sessão e aceitam o proprietário e os membros do projeto. A listagem segue a ordem de criação, da mais antiga à mais recente, com desempate pelo ID.

| Método e caminho | Resposta de sucesso |
| --- | --- |
| `GET /api/projects/:projectId/tasks` | `200` com `{ tasks }` |
| `POST /api/projects/:projectId/tasks` | `201` com `{ task }` |
| `PATCH /api/projects/:projectId/tasks/:taskId` | `200` com `{ task }` |
| `DELETE /api/projects/:projectId/tasks/:taskId` | `204` com corpo vazio |

Cada tarefa retorna `id`, `projectId`, `title`, `description`, `dueDate`, `priority`, `status`, `createdAt` e `updatedAt`. O `POST` exige um `title` com pelo menos um caractere após remover espaços nas bordas. `description` aceita texto ou `null`. `dueDate` usa `AAAA-MM-DD` ou `null`. `priority` aceita `LOW`, `MEDIUM` e `HIGH`, com padrão `MEDIUM`. `status` aceita `TODO`, `IN_PROGRESS` e `DONE`, com padrão `TODO`.

O `PATCH` aceita qualquer subconjunto de campos editáveis com pelo menos um campo. Envie `{ "status": "IN_PROGRESS" }` para mover uma tarefa ou `null` em `description` ou `dueDate` para limpar o campo.

Dados inválidos retornam `400` com `INVALID_TASK`. Sessões ausentes ou inválidas retornam `401`. Um projeto ausente ou inacessível retorna `404` com `PROJECT_NOT_FOUND` nas rotas de coleção. Nas rotas de item, a resposta para uma tarefa ausente ou inacessível é `404` com `TASK_NOT_FOUND`.

## 12. Deploy

O plano prevê uma VPS Ubuntu. Provedor, domínio e servidor provisionado seguem pendentes. O firewall deverá permitir tráfego público nas portas 80 e 443 do Nginx e restringir SSH ao acesso administrativo. O PostgreSQL e o monitoramento ficam na rede interna. O HTTPS usará certificado do Let's Encrypt com renovação automática.

Nomes propostos para os segredos do workflow:

- `DEPLOY_HOST`
- `DEPLOY_USER`
- `DEPLOY_SSH_KEY`
- `DEPLOY_KNOWN_HOSTS`
- `GHCR_READ_TOKEN`, se a VPS precisar baixar imagens privadas

O GitHub Actions disponibiliza `GITHUB_TOKEN` automaticamente. Para publicar no GHCR, o workflow poderá conceder a esse token permissão de escrita em pacotes.

## 13. Monitoramento

A API informa a disponibilidade da conexão com o banco em `/api/health`. O plano prevê que o Prometheus colete volume de requisições, latência e respostas por status HTTP. O Grafana consultará essas séries para exibir os painéis. A instrumentação, os painéis e o acesso autenticado aguardam configuração. O endereço ficará na seção [Endereços em HTTPS](#3-endereços-em-https).

## 14. Decisões técnicas

- React, Vite e TypeScript dão à interface um ciclo de desenvolvimento rápido e verificação de tipos na compilação. Tailwind e ReUI permitem reutilizar componentes, incluindo o Kanban previsto.
- Express mantém a API HTTP enxuta. PostgreSQL oferece integridade relacional para projetos, membros e tarefas. Prisma centraliza o schema e as migrações.
- O proxy local segue a convenção de rotas prevista no Nginx. A rota de saúde sinaliza a disponibilidade verificando uma consulta real.
- Para as futuras imagens, a proposta é usar builds em múltiplos estágios e fixar tags e digests. A escolha da distribuição deve considerar tamanho e compatibilidade das dependências nativas com Node.js e Prisma.
- Se a estrutura fosse refeita, a integração com PostgreSQL em um clone limpo entraria na primeira entrega para detectar problemas de configuração mais cedo.

### Referências visuais do frontend

Use as imagens em [`refs/`](refs/) como referência de layout ao implementar as telas de projetos e tarefas.

- Use a barra lateral, o cabeçalho e a distribuição de colunas como referência para a página do projeto. Monte o quadro com o Kanban do ReUI e use as colunas **A fazer**, **Em andamento** e **Concluída**. Nos cartões, dê destaque ao título, à prioridade e ao prazo. [Referência do quadro Kanban](refs/kanban_board.png)
- Use os cartões, badges e controles como referência de espaçamento, tipografia e hierarquia visual. Implemente esses elementos com ReUI e Tailwind, com a identidade, os dados e os rótulos do TaskFlow. [Referência dos componentes](refs/components.png)

Em telas estreitas, adapte a navegação e permita rolar o quadro na horizontal para manter os cartões legíveis.

## 15. Problemas encontrados

| Erro observado                                                                                               | Tratamento                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| O README inicial usava UTF-16, e a ferramenta de edição retornou erro de UTF-8 inválido.                     | O arquivo foi convertido para UTF-8 antes da edição.                                                                             |
| Uma instalação com cache preferencial retornou `ETARGET` para `use-sync-external-store`.                     | A instalação foi repetida consultando o registro do npm e concluiu com o lockfile atualizado.                                    |
| O Docker Desktop perdeu a conexão com o daemon durante o download do PostgreSQL e retornou `unexpected EOF`. | O fluxo de desenvolvimento foi documentado com PostgreSQL nativo. A verificação com um banco real ficou pendente nessa execução. |

## 16. Custos e limpeza

Em produção, VPS, domínio, discos, backups, retenção de imagens no GHCR, tráfego e minutos de CI podem gerar cobrança. Os valores dependem do provedor e do uso.

Para desligar uma futura instalação, desative o deploy automático e rode `docker compose down` no diretório da stack. O comando preserva os volumes. Faça backup antes de excluir dados persistentes. Para encerrar cobranças, remova no provedor a VPS e os discos ou snapshots dispensáveis e revise a renovação do domínio e a retenção no GHCR.

## 17. Contribuição de cada integrante

| Integrante          | Contribuição registrada                                                    |
| ------------------- | -------------------------------------------------------------------------- |
| Victor Gustavo      | Commit inicial e estrutura base do frontend, do backend e da rota de saúde |
| Segundo integrante  | A confirmar                                                                |
| Terceiro integrante | A confirmar                                                                |

Esta documentação acompanha o código atual. A tag `v1.0` ainda aguarda publicação.
