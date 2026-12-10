# TaskFlow — Gerenciador de tarefas

Crie projetos, adicione pessoas pelo e-mail e organize tarefas por prioridade, prazo e status em um quadro Kanban.

## Arquitetura

O frontend usa React, Vite, Tailwind CSS e ReUI. O backend usa Node.js, Express, Prisma e PostgreSQL. Em produção, o Nginx serve o frontend em `/` e encaminha `/api` ao Express. O PostgreSQL usa um volume persistente. Somente o Nginx publica portas externamente.

Nas etapas de interface de projetos, tarefas e Kanban, consulte as [referências visuais do frontend](../README.md#referências-visuais-do-frontend) para orientar o layout e a composição dos componentes.

## Premissas do MVP

- O cadastro de contas é aberto e o login usa e-mail e senha.
- Quem cria o projeto se torna proprietário. Apenas o proprietário pode adicionar membros. Proprietário e membros podem consultar o projeto e criar, editar, mover e excluir suas tarefas.
- A inclusão por e-mail funciona para contas existentes. Se a conta ainda não existir, a interface orienta o proprietário a pedir que a pessoa se cadastre.
- Cada tarefa pertence a um projeto. O título é obrigatório. Descrição e data de prazo são opcionais. As prioridades são **Baixa**, **Média** e **Alta**. As colunas são **A fazer**, **Em andamento** e **Concluída**. O quadro persiste o status e ordena os cartões de cada coluna pela data de criação.

## 10 etapas de implementação

| Etapa | Responsável | Entrega | Critério de aceite |
| --- | --- | --- | --- |
| **1. Base do projeto** | Pessoa 1 | Organizar `frontend/` e `backend/`. Configurar a stack, o proxy local de `/api`, `GET /api/health` e os comandos de instalação, lint, build, testes e migrations. | A outra pessoa consegue subir o projeto seguindo o README. O frontend abre em `/`, a API responde em `/api/health` e o Prisma conecta ao PostgreSQL local. |
| **2. Contas e autenticação** | Pessoa 2 | Criar o modelo de usuário e implementar cadastro, login, sessão e logout no frontend e na API. Normalizar e-mail, aplicar unicidade, armazenar hash da senha e usar cookie de sessão `HttpOnly` com proteção adequada para produção. | A pessoa cria uma conta, entra, recarrega a página com a sessão ativa e sai. Credenciais inválidas e e-mails duplicados são tratados. A API rejeita acesso privado sem sessão. |
| **3. API de projetos** | Pessoa 1 | Criar `Project` e `ProjectMember` com os papéis de proprietário e membro. Implementar criação, listagem e consulta. Criar o projeto e o vínculo do proprietário na mesma transação. | O projeto criado aparece para o proprietário. Uma conta sem vínculo fica sem acesso pela listagem e pela consulta direta. |
| **4. Interface de projetos** | Pessoa 2 | Criar a lista, o formulário de criação e a página do projeto que receberá membros e tarefas. Tratar carregamento, lista vazia e erros. | A pessoa autenticada consegue criar, listar e abrir projetos. Um link de projeto inacessível exibe uma mensagem apropriada. |
| **5. API de membros** | Pessoa 1 | Implementar a listagem de membros e a inclusão por e-mail. Validar acesso ao projeto, restringir a inclusão ao proprietário e garantir um único vínculo por usuário e projeto. | O proprietário adiciona uma conta existente. A API trata e-mail desconhecido, inclusão repetida e tentativa de inclusão por membro. A conta adicionada passa a ver o projeto. |
| **6. Interface de membros** | Pessoa 2 | Exibir membros e seus papéis. Criar o formulário de inclusão por e-mail para o proprietário e mostrar o resultado da operação. | O proprietário adiciona um membro e vê a lista atualizada. Um membro consegue consultar a lista. A interface informa quando o e-mail ainda precisa de cadastro. |
| **7. API de tarefas** | Pessoa 1 | Criar `Task` e os endpoints de criação, listagem, edição e exclusão por projeto. Validar campos, permitir a alteração isolada de status e restringir as operações aos membros e às tarefas do projeto indicado. | Proprietário e membros conseguem criar, consultar, editar, mover e excluir tarefas. A API rejeita dados inválidos, contas externas e IDs de tarefas de outro projeto. |
| **8. Interface de tarefas** | Pessoa 2 | Criar formulários, confirmação de exclusão e uma lista inicial que exiba prioridade, prazo e status. Preparar os formulários e ações para reaproveitamento no quadro. | A pessoa cria, edita e exclui pela interface. Cancelar a exclusão preserva o item, e um erro ao salvar mantém os dados digitados. |
| **9. Quadro Kanban com ReUI** | Pessoa 1 | Agrupar cartões por status, reaproveitar as ações da etapa 8 e persistir a troca de coluna ao soltar o cartão com `onValueCommit`. Permitir a troca pelo formulário e sincronizar com o servidor se a gravação falhar. | O cartão permanece na coluna correta após recarregar. A troca também funciona pelo formulário. Erros de gravação geram feedback e restauram o estado confirmado. [Documentação do Kanban do ReUI](https://reui.io/docs/components/base/kanban) |
| **10. Integração e aceite** | Pessoa 2 | Validar o fluxo completo com três contas, corrigir falhas de integração e consolidar as instruções locais e os comandos usados pelo CI. | O proprietário cria um projeto e adiciona um membro. Ambos conseguem trabalhar nas tarefas. A terceira conta tem seu acesso recusado pela API. Lint, build, testes e a verificação de `/` e `/api/health` passam. |

## Ordem de trabalho da dupla

- A etapa **1** prepara o ambiente e a etapa **2** entrega a autenticação usada pelas demais.
- Nos pares **3 e 4**, **5 e 6**, **7 e 8**, a dupla combina primeiro o contrato da API, incluindo campos, respostas e erros. O frontend pode usar dados simulados enquanto o backend avança. Cada par termina com a validação pela API real.
- A etapa **9** começa após **7 e 8**. A etapa **10** valida o conjunto depois que todas as anteriores forem integradas.
- Cada etapa vai em um pull request revisado pela outra pessoa, com o critério de aceite verificado antes do merge.

## Infraestrutura e CI/CD

A infraestrutura fica fora das 10 etapas. Ela inclui Docker, Docker Compose, Nginx, VPS Ubuntu, TLS com Let's Encrypt, volume persistente do PostgreSQL, coleta de métricas com Prometheus e dashboards no Grafana.

No GitHub Actions, o pull request executa validações e testes, gera as imagens Docker de frontend e backend e sobe os containers para o teste de integração. Após aprovação e merge na `main`, o pipeline publica as imagens versionadas no GHCR, atualiza os serviços na VPS e valida HTTPS, o frontend em `/` e a API em `/api/health`.
