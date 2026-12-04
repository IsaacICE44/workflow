<div align="center">

<img src="docs/assets/banner.svg" alt="Workflow. Do pedido ao pronto, com prova." width="100%">

<br>

[![Testes](https://github.com/IsaacICE44/workflow/actions/workflows/testes.yml/badge.svg)](https://github.com/IsaacICE44/workflow/actions/workflows/testes.yml)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)
[![Versão 1.15.0](https://img.shields.io/badge/vers%C3%A3o-1.15.0-informational.svg)](https://github.com/IsaacICE44/workflow/releases/latest)

**[Começar](#-comece-em-dois-minutos)** · **[Como funciona](#-como-funciona)** · **[Revisão](#-três-níveis-de-revisão)** · **[Pacote](#-o-que-vem-no-pacote)** · **[English](README.en.md)**

</div>

<br>

Um assistente de código costuma dizer que terminou sem mostrar a prova. O **Workflow** fica entre o seu pedido e o "pronto": escolhe o caminho certo para a tarefa, roda as verificações do projeto antes de gastar modelo e só aprova uma entrega com evidência.

Serve para **software**, **jogos** e **trabalhos sem código**, como um relatório, uma pesquisa ou uma análise de dados.

## 🧭 Como funciona

<div align="center">
<img src="docs/assets/fluxo.svg" alt="Fluxo: pedido, rota, execução, verificações, revisão única e entrega com prova" width="100%">
</div>

<br>

| | Sem o Workflow | Com o Workflow |
| :-: | --- | --- |
| 🎯 | Você precisa saber qual skill ou comando chamar | Você descreve o resultado e ele escolhe a rota, dizendo qual foi |
| ✅ | "Terminei", sem prova | Testes, lint, build e medições rodam antes, e uma falha bloqueia a aprovação |
| 💸 | Vários revisores relendo tudo | Uma revisão sobre o que mudou; a cadeia de críticos só quando você pede |
| 🔒 | O código precisa ir para um modelo pago | A equipe de revisão também roda em modelos locais |
| 🧠 | O contexto some entre uma sessão e outra | A memória do projeto guarda decisões e pendências em Markdown |

## 🚀 Comece em dois minutos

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

> [!NOTE]
> No Codex, o plugin entrega as skills. Os subagentes `workflow:*` existem só no Claude Code. A sugestão automática de rotas e a consulta automática à memória dependem dos hooks do Claude Code. No Codex, a skill usa os perfis de agente como texto.

**Outras IAs: OpenCode, Copilot, Gemini, Antigravity, Qwen, Cursor, Windsurf, Continue, Kiro, Trae, Roo, Goose, Factory e Augment**

```sh
node scripts/instalar.mjs
```

O instalador coloca as 13 skills na pasta `skills` de cada uma dessas IAs que existir na máquina, com os caminhos do plugin já resolvidos. Nelas as skills se chamam `workflow` e `workflow-<nome>`. Rode de novo depois de atualizar o plugin e use `--remover` para desinstalar. A rota e a memória ficam disponíveis pelo comando `node hooks/lembrar.mjs "<pedido>"`, que a skill manda executar no início da tarefa.

Abra uma nova sessão (ou rode `/reload-plugins` no Claude Code) e diga o que você quer e como conferir. O comando `/workflow:workflow` é opcional: use-o quando quiser chamar a skill de forma explícita.

```text
Corrigir o login que falha com e-mail em maiúsculas. Os testes de autenticação precisam passar.

Escrever o relatório do experimento com os dados da planilha. Cada número citado precisa bater com a fonte.

/workflow:workflow Exportar o cubo do Blender e conferir no Unreal: a malha mede 100 cm em cada eixo e tem o slot M_Cubo.
```

> [!TIP]
> Diga `modo foco` para receber atualizações de até três linhas, e `sair do modo foco` para voltar ao formato padrão.

## 🔍 Três níveis de revisão

| Nível | Quando roda | O que faz |
| --- | --- | --- |
| **1. Verificações do projeto** | Sempre, antes de qualquer parecer | Executa testes, lint, build e os comandos declarados. Não usa modelo. |
| **2. Revisão única** | Por padrão | Um revisor lê as alterações e relata só o que sustenta com evidência. |
| **3. Cadeia de críticos** | Quando você pede | O crítico par de quem alterou algo e o crítico de entrega por último. Peça a cadeia completa para usar todos os níveis. |

<details>
<summary><b>🗺️ Tabela de rotas: o que você pede e o que ele usa</b></summary>

<br>

| Situação | Rota |
| --- | --- |
| Pedido com decisões em aberto | `workflow:brainstorming` |
| Solução definida, com várias etapas | `workflow:writing-plans` e `workflow:executing-plans` |
| Bug ou comportamento inesperado | `workflow:systematic-debugging` |
| Código que pede testes | `workflow:test-driven-development` |
| Tarefas independentes em paralelo | `workflow:subagent-driven-development` |
| Revisar uma entrega | `workflow:code-reviewer` ou `workflow:delivery-reviewer` |
| Segurança, banco de dados ou práticas de uma linguagem | `workflow:revisor-seguranca`, `workflow:revisor-banco-de-dados` ou `workflow:revisor-de-stack` |
| Documentação, limpeza ou testes de ponta a ponta | `workflow:documentador`, `workflow:limpador-de-codigo` ou `workflow:testador-e2e` |
| Pesquisa com fontes ou análise de dados | `workflow:pesquisador` ou `workflow:analista-de-dados` |
| Página com design próprio, entrevista para afiar o plano, menos código ou auditoria de segurança em fases | [skills externas](library/externas/CATALOGO.md): Hallmark, Matt Pocock, Ponytail e security-audit |
| Segunda opinião de outra IA | `node scripts/segunda-opiniao.mjs`, com o Antigravity (Gemini) ou o Codex |
| Antes de dizer que terminou | `workflow:verification-before-completion` |
| Prática de uma stack ou área | busca na biblioteca de 314 skills |
| Jogo ou asset 3D | roteador de jogos, com 12 engines |

A lista completa está na [skill principal](skills/workflow/SKILL.md).

</details>

<details>
<summary><b>🖥️ Revisão com modelos locais</b></summary>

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
<summary><b>🧠 Memória por projeto</b></summary>

<br>

Use `--memoria .workflow-memoria` na revisão local para consultar notas antes da execução e registrar o resultado ao final. As notas são arquivos Markdown que você pode abrir e editar; o índice é refeito a partir delas. Requer Python 3.10+.

```powershell
python scripts/memoria.py --root .workflow-memoria buscar "stamina esquiva"
python scripts/memoria.py --root .workflow-memoria ler descobertas/stamina.md
```

A busca ignora acentos, aceita prefixos de quatro letras ou mais e deixa de fora notas que só coincidem em palavras comuns. O [roteiro de integração](skills/workflow/references/memoria-e-mapeamento.md) descreve a captura, a consulta e o mapeamento planejado de requisitos e código.

</details>

<details>
<summary><b>💸 Quanto custa em tokens</b></summary>

<br>

Revisar mais custa mais. No Claude Code, cada revisor é um subagente com custo próprio de arranque e de leitura de arquivos. No Codex, a revisão usa um subagente nativo quando houver; senão, roda na própria conversa. Por isso o padrão é uma revisão só, depois das verificações do projeto.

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
| Workflow em cadeia, com os críticos do perfil e consulta sob demanda | 13.114 | 6 |
| Workflow em cadeia completa, com consulta sob demanda | 18.195 | 13 |
| Workflow com revisão cruzada | 134.587 | 288 |

Com `--perfil`, a cadeia usa só os críticos envolvidos no pedido e fica 8,3% abaixo do fluxo manual nesse cenário. A cadeia completa (`--cadeia-completa`) mantém os 12 níveis de revisão e usa 27,2% mais tokens que o fluxo manual. Em modelos locais, esse custo é tempo de máquina.

</details>

## 📦 O que vem no pacote

| | Componente | Conteúdo |
| :-: | --- | --- |
| 🧩 | [Skills](skills) | A skill principal `workflow`, com a tabela de rotas, e [12 skills de desenvolvimento](third-party/superpowers/README.md). |
| 🤖 | [Agentes](agents) | 142 agentes próprios: 33 carregados (21 executores e revisores especializados e 12 críticos) e [109 especialistas sob demanda](library/agentes/CATALOGO.md), que só ocupam contexto quando usados. |
| 📚 | [Biblioteca sob demanda](library/ecc/CATALOG.md) | 314 skills indexadas, abertas só quando a tarefa pede. |
| 🧰 | [Skills externas](library/externas/CATALOGO.md) | 24 skills de outros autores, revisadas antes de entrar: [Hallmark](https://github.com/Nutlope/hallmark), 18 do [Matt Pocock](https://github.com/mattpocock/skills), 4 do [Ponytail](https://github.com/DietrichGebert/ponytail) e a [security-audit](https://github.com/cloudflare/security-audit-skill) da Cloudflare, todas sob MIT. O Impeccable ficou de fora, e do Matt Pocock entraram só essas 18: as demais gravam segredos, fazem commit, push ou pull request por conta própria, ou dependem de um gerenciador de issues configurado. Veja [O que ficou de fora](library/externas/CATALOGO.md#o-que-ficou-de-fora). |
| 🤝 | [Segunda opinião](scripts/segunda-opiniao.mjs) | Pede um parecer ao Antigravity (Gemini) ou ao Codex, em modo somente leitura. Os arquivos citados são enviados ao serviço escolhido. |
| 🎮 | [Skills para jogos](library/gamedev/README.md) | 79 skills, o [Router](library/gamedev/router/SKILL.md) e seis skills de Unreal, sob [Apache 2.0](library/gamedev/LICENSE) com [NOTICE](library/gamedev/NOTICE). |
| 🛠️ | [Ferramentas](library/tools/README.md) | Watch sob demanda. O RTK e o Context Mode são usados quando estão instalados na máquina. |
| 🧠 | [Memória por projeto](skills/workflow/references/memoria-e-mapeamento.md) | Notas Markdown com busca local. No Claude Code, com Python 3.10+, até três notas relacionadas chegam a cada pedido, sem comando. A gravação não é captura automática: o agente grava as notas com `scripts/nota.mjs`. |
| 📊 | [Medidor de consumo](scripts/consumo.mjs) | Consumo real de tokens por tipo de agente. |

<details>
<summary><b>Expor Router e Unreal como plugins próprios no Claude Code</b></summary>

<br>

A partir da raiz do Workflow:

```powershell
claude plugin marketplace add (Resolve-Path ./library/gamedev).Path
claude plugin install router@awesome-gamedev-agent-skills
claude plugin install unreal@awesome-gamedev-agent-skills
```

</details>

## 🧪 Desenvolvimento

| Pasta | Conteúdo |
| --- | --- |
| `skills/workflow/` | Instruções usadas pelos agentes |
| `agents/` e `config/equipe.json` | Agentes e equipe de revisão local |
| `hooks/` | Início de sessão, rota e memória a cada pedido e RTK nos comandos de terminal |
| `scripts/` | CLI, gerenciamento dos modelos, memória e medidor de consumo |
| `library/` | Material consultado sob demanda |

```sh
node --test scripts/revisao-local.test.mjs scripts/consumo.test.mjs scripts/memoria-local.test.mjs scripts/agentes.test.mjs scripts/rotas.test.mjs scripts/instalar.test.mjs scripts/segunda-opiniao.test.mjs
python -m unittest discover -s scripts
```

> [!NOTE]
> O Workflow ainda está em desenvolvimento. Relatos de problema e sugestões são bem-vindos nas [issues](https://github.com/IsaacICE44/workflow/issues). Ao relatar uma falha da revisão local, anexe o relatório JSON da execução.

## 📄 Licença

O conteúdo original do Workflow é distribuído sob a [licença MIT](LICENSE). Os componentes do [ECC](third-party/ecc/README.md), do [Superpowers](third-party/superpowers/README.md) e as [skills externas](library/externas/CATALOGO.md) mantêm suas licenças e créditos.
