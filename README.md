<div align="center">

# Workflow

**Do pedido ao "pronto", com prova.**

Um plugin para Claude Code e Codex que escolhe o caminho certo para cada tarefa,<br>
roda as verificações do seu projeto antes de gastar modelo<br>
e só aprova uma entrega com evidência.

[![Testes](https://github.com/IsaacICE44/workflow/actions/workflows/testes.yml/badge.svg)](https://github.com/IsaacICE44/workflow/actions/workflows/testes.yml)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)
[![Versão 1.9.0](https://img.shields.io/badge/vers%C3%A3o-1.9.0-informational.svg)](.claude-plugin/plugin.json)

[Começar](#comece-em-dois-minutos) · [Como funciona](#como-funciona) · [O que vem no pacote](#o-que-vem-no-pacote) · [English](README.en.md)

</div>

---

Um assistente de código costuma dizer que terminou sem mostrar a prova. O Workflow fica entre o pedido e o "pronto": você descreve o resultado esperado, ele escolhe a skill, o agente ou o comando adequado, executa os checks do projeto e só então pede uma revisão.

Serve para software, jogos e trabalhos sem código, como um relatório, uma pesquisa ou uma análise de dados.

## Como funciona

```mermaid
flowchart LR
    A[Seu pedido] --> B[Rota escolhida<br>pela skill]
    B --> C[Execução]
    C --> D{Verificações<br>do projeto}
    D -->|Falhou| C
    D -->|Passou| E[Uma revisão<br>sobre as alterações]
    E -->|Devolve com evidência| C
    E -->|Aprova| F[Entrega com<br>evidências]
```

1. **Você descreve o resultado.** Não precisa conhecer os comandos: a skill tem uma tabela de rotas e diz em uma linha qual escolheu.
2. **As verificações rodam primeiro.** Testes, lint, build e os comandos que o projeto declara não gastam modelo. Uma falha volta direto para a correção.
3. **Uma revisão, sobre o que mudou.** Um revisor lê as alterações e só relata o que consegue sustentar com evidência.
4. **Cadeia de críticos quando você pedir.** Para entregas que pedem mais rigor, críticos especializados revisam em ordem, com o crítico de entrega por último.

## O que ele resolve

| Problema | Como o Workflow trata |
| --- | --- |
| O modelo declara sucesso sem evidência | Os checks executam comandos do projeto e conferem medições gravadas. Uma verificação que falha bloqueia a aprovação antes de qualquer chamada a modelo. |
| Você não sabe qual skill ou comando usar | A tabela de rotas liga cada situação à skill, ao agente ou ao script certo, e um aviso no início da sessão lembra o assistente de carregá-la. |
| Revisar gasta tokens demais | O padrão é uma única revisão sobre as alterações. A cadeia de críticos roda só a pedido, e um script mede o consumo real por agente. |
| O código não pode sair da máquina | A equipe de revisão também roda em `llama-server` com pesos GGUF. Com pouca memória de vídeo, o Workflow carrega um modelo por vez. |
| O contexto se perde entre uma execução e outra | A memória por projeto guarda decisões, descobertas e pendências em Markdown e devolve até quatro linhas relevantes por consulta. |
| Skills genéricas não conhecem a sua engine | O roteador de jogos escolhe instruções por engine e tarefa, incluindo Unreal e a cadeia Blender → Unreal. |

## Comece em dois minutos

**Claude Code**

```sh
claude plugin marketplace add IsaacICE44/workflow
claude plugin install workflow@workflow --scope user
```

**Codex**

```sh
git clone https://github.com/IsaacICE44/workflow.git
cd workflow
codex plugin marketplace add .
codex plugin add workflow@workflow
```

Abra uma nova sessão (ou execute `/reload-plugins` no Claude Code) e descreva o resultado esperado e como verificá-lo:

```text
/workflow:workflow Corrigir o login que falha com e-mail em maiúsculas. Os testes de autenticação precisam passar.
```

```text
/workflow:workflow Escrever o relatório do experimento com os dados da planilha. Cada número citado precisa bater com a fonte.
```

```text
/workflow:workflow Exportar o cubo do Blender e conferir no Unreal: a malha mede 100 cm em cada eixo e tem o slot M_Cubo.
```

Use `modo foco` para receber atualizações de até três linhas e `sair do modo foco` para voltar ao formato padrão.

## O que você pede e o que ele usa

| Situação | Rota |
| --- | --- |
| Pedido com decisões em aberto | `workflow:brainstorming` |
| Solução definida, com várias etapas | `workflow:writing-plans` e `workflow:executing-plans` |
| Bug ou comportamento inesperado | `workflow:systematic-debugging` |
| Código que pede testes | `workflow:test-driven-development` |
| Tarefas independentes em paralelo | `workflow:subagent-driven-development` |
| Revisar uma entrega | `workflow:code-reviewer` ou `workflow:delivery-reviewer` |
| Antes de dizer que terminou | `workflow:verification-before-completion` |
| Prática de uma stack ou área | busca na biblioteca de 314 skills |
| Jogo ou asset 3D | roteador de jogos, com 12 engines |

A lista completa está na [skill principal](skills/workflow/SKILL.md).

## Três níveis de revisão

| Nível | Quando roda | O que faz |
| --- | --- | --- |
| Verificações do projeto | Sempre, antes de qualquer parecer | Executa testes, lint, build e os comandos declarados. Não usa modelo. |
| Revisão única | Por padrão | Um revisor lê as alterações e relata problemas com evidência. |
| Cadeia de críticos | Quando você pede | O crítico par de quem alterou algo e o crítico de entrega por último. Peça a cadeia completa para usar todos os níveis. |

<details>
<summary><strong>Revisão com modelos locais</strong></summary>

<br>

A CLI de revisão local requer o repositório clonado, Node.js 20+ e instâncias de `llama-server`. Ela usa os 12 pares de executor e crítico, e o primeiro comando lista os 24 agentes sem iniciar modelos.

```sh
node scripts/revisao-local.mjs --listar
node scripts/revisao-local.mjs pedido.txt relatorio.json 3 --cadeia --perfil perfil.json --memoria .workflow-memoria
```

O relatório registra o estado final, cada verificação e cada parecer. Trecho ilustrativo:

```json
{
  "status": "impasse: evidência objetiva falhou em escala",
  "verificacoes": [
    { "criterio": "exportacao", "estado": "verificado", "codigo": 0 },
    { "criterio": "escala", "estado": "falhou", "codigo": 1 }
  ]
}
```

Os modelos locais devolvem propostas de alteração; quem aplica as mudanças no projeto é você. Veja como configurar endpoints, modelos e agentes extras em [Modelos locais](docs/modelos-locais.md) e como declarar critérios, comandos e evidências em [Revisão por critérios e evidências](docs/revisao-por-criterios.md).

</details>

<details>
<summary><strong>Memória por projeto</strong></summary>

<br>

Use `--memoria .workflow-memoria` na revisão local para consultar notas antes da execução e registrar o resultado ao final. As notas são arquivos Markdown que você pode abrir e editar; o índice é refeito a partir delas. Requer Python 3.10+.

```powershell
python scripts/memoria.py --root .workflow-memoria buscar "stamina esquiva"
python scripts/memoria.py --root .workflow-memoria ler descobertas/stamina.md
```

A busca ignora acentos, aceita prefixos de quatro letras ou mais e deixa de fora notas que só coincidem em palavras comuns. O [roteiro de integração](skills/workflow/references/memoria-e-mapeamento.md) descreve a captura, a consulta e o mapeamento planejado de requisitos e código.

</details>

## O que vem no pacote

| Componente | Conteúdo |
| --- | --- |
| [Skills](skills) | A skill principal `workflow`, com a tabela de rotas, e [12 skills de desenvolvimento](third-party/superpowers/README.md), como brainstorming, planejamento, depuração e verificação. |
| [Agentes](agents) | 24 agentes: 12 executores (planejamento, arquitetura, exploração, revisão de código, build, TDD, desempenho, acessibilidade, entrega e três papéis 3D) e 12 críticos. |
| [Biblioteca sob demanda](library/ecc/CATALOG.md) | 314 skills indexadas. O Workflow abre apenas as instruções pertinentes à tarefa. |
| [Skills para jogos](library/gamedev/README.md) | 79 skills, o [Router](library/gamedev/router/SKILL.md) e seis skills de Unreal, sob [Apache 2.0](library/gamedev/LICENSE) com [NOTICE](library/gamedev/NOTICE). |
| [Ferramentas](library/tools/README.md) | Watch, Context Mode, RTK e Headroom. Os executáveis de RTK e Headroom têm alvo Windows x64, e os servidores MCP só iniciam quando você os configura. |
| [Memória por projeto](skills/workflow/references/memoria-e-mapeamento.md) | Notas Markdown com índice SQLite FTS5 reconstruível. |
| [Medidor de consumo](scripts/consumo.mjs) | Mostra o consumo real de tokens por tipo de agente nos transcripts do Claude Code. |

Para expor Router e Unreal como plugins próprios no Claude Code, execute a partir da raiz do Workflow:

```powershell
claude plugin marketplace add (Resolve-Path ./library/gamedev).Path
claude plugin install router@awesome-gamedev-agent-skills
claude plugin install unreal@awesome-gamedev-agent-skills
```

## Quanto custa em tokens

Revisar mais custa mais. No Claude Code e no Codex, cada revisor é um subagente com custo próprio de arranque e de leitura de arquivos. Por isso o padrão é uma revisão só, depois das verificações do projeto.

Para ver o consumo real na sua máquina, por tipo de agente:

```sh
node scripts/consumo.mjs
```

O script lê apenas os contadores de uso dos transcripts, sem abrir o conteúdo das conversas.

Para a CLI local, o [benchmark reproduzível](docs/benchmark-tokens.md) estima o texto enviado em cada modo. No cenário de exportar um cubo do Blender e conferir a importação no Unreal, com uma correção:

| Modo | Tokens estimados | Pareceres |
| --- | ---: | ---: |
| Manual com skills separadas | 14.306 | 2 |
| Workflow seletivo | 25.289 | 3 |
| Workflow em cadeia, com consulta sob demanda em todos os papéis | 17.239 | 13 |
| Workflow com revisão cruzada | 134.587 | 288 |

A cadeia com consulta sob demanda usa 20,5% mais tokens que o fluxo manual nesse cenário e mantém os 12 níveis de revisão. Em modelos locais, esse custo é tempo de máquina.

## Desenvolvimento

- `skills/workflow/` contém as instruções usadas pelos agentes.
- `agents/` e `config/equipe.json` definem os agentes e a equipe de revisão local.
- `hooks/` contém o aviso de início de sessão.
- `scripts/` contém a CLI, o gerenciamento dos modelos, a memória por projeto e o medidor de consumo.
- `library/` contém o material consultado sob demanda.

A suíte usa servidores simulados para testar revisão, perfis, memória e troca de modelos.

```sh
node --test scripts/revisao-local.test.mjs scripts/consumo.test.mjs
python -m unittest discover -s scripts
```

O Workflow ainda está em desenvolvimento. Relatos de problema e sugestões são bem-vindos nas [issues](https://github.com/IsaacICE44/workflow/issues). Ao relatar uma falha da revisão local, anexe o relatório JSON da execução.

## Licença

O conteúdo original do Workflow é distribuído sob a [licença MIT](LICENSE). Os componentes do [ECC](third-party/ecc/README.md) e do [Superpowers](third-party/superpowers/README.md) mantêm suas licenças e créditos.
