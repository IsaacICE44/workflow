# Workflow

[![Testes](https://github.com/IsaacICE44/workflow/actions/workflows/testes.yml/badge.svg)](https://github.com/IsaacICE44/workflow/actions/workflows/testes.yml)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)
[![Versão 1.9.0](https://img.shields.io/badge/vers%C3%A3o-1.9.0-informational.svg)](.claude-plugin/plugin.json)

**Revisão em cadeia para Claude Code e Codex: 12 pares de executor e crítico que só aprovam uma entrega com evidência, e que também rodam em modelos locais.**

[English](README.en.md)

Um assistente de código costuma dizer que terminou sem mostrar a prova. O Workflow coloca uma equipe de revisão entre o pedido e o "pronto": os comandos de verificação do seu projeto rodam antes dos modelos, uma falha impede a aprovação, e cada parecer registra a versão exata que foi revisada.

```mermaid
flowchart LR
    A[Pedido e critérios] --> B[Executores e verificações]
    B --> C[Crítico ativo]
    C -->|Devolve com evidência| B
    C -->|Aprova a versão| D[Próximo crítico]
    D --> E[Relatório da entrega]
```

## O que ele resolve

| Problema | Como o Workflow trata |
| --- | --- |
| O modelo declara sucesso sem evidência | Os checks do perfil executam comandos do projeto e conferem medições gravadas. Uma verificação que falha bloqueia a aprovação antes de qualquer chamada a modelo. |
| Uma única revisão deixa passar defeitos | Doze críticos revisam em ordem, cada um a versão completa. Quem aprova passa a ajudar nas correções pedidas pelo nível seguinte. |
| Revisar com modelos pagos custa caro, ou o código não pode sair da máquina | A mesma equipe roda em `llama-server` com pesos GGUF. Com pouca memória de vídeo, o Workflow carrega um modelo por vez. |
| O contexto se perde entre uma execução e outra | A memória por projeto guarda decisões, descobertas e pendências em Markdown e devolve até quatro linhas relevantes por consulta. |
| Skills genéricas não conhecem a sua engine | O roteador de jogos escolhe instruções por engine e tarefa, incluindo Unreal e a cadeia Blender → Unreal. |

## Comece em dois minutos

**Claude Code**

```sh
claude plugin marketplace add IsaacICE44/workflow
claude plugin install workflow@workflow --scope user
```

Abra uma nova sessão ou execute `/reload-plugins` e descreva o resultado esperado e como verificá-lo:

```text
/workflow:workflow Exportar o cubo do Blender e conferir no Unreal: a malha mede 100 cm em cada eixo e tem o slot M_Cubo.
```

Use `modo foco` para receber atualizações de até três linhas e `sair do modo foco` para voltar ao formato padrão.

**Codex**

```sh
git clone https://github.com/IsaacICE44/workflow.git
cd workflow
codex plugin marketplace add .
codex plugin add workflow@workflow
```

## Revisão com modelos locais

A CLI de revisão local requer o repositório clonado, Node.js 20+ e instâncias de `llama-server`. O primeiro comando lista os 24 agentes sem iniciar modelos.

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

## O que vem no pacote

| Componente | Conteúdo |
| --- | --- |
| [Agentes](agents) | 24 agentes: 12 executores (planejamento, arquitetura, exploração, revisão de código, build, TDD, desempenho, acessibilidade, entrega e três papéis 3D) e 12 críticos, com instruções curtas para caber no contexto de modelos locais. |
| [Skills](skills) | A skill principal `workflow` e [12 skills de desenvolvimento](third-party/superpowers/README.md), como brainstorming, planejamento, depuração e verificação. |
| [Biblioteca sob demanda](library/ecc/CATALOG.md) | 314 skills indexadas. O Workflow abre apenas as instruções pertinentes à tarefa. |
| [Skills para jogos](library/gamedev/README.md) | 79 skills, o [Router](library/gamedev/router/SKILL.md) e seis skills de Unreal, sob [Apache 2.0](library/gamedev/LICENSE) com [NOTICE](library/gamedev/NOTICE). |
| [Ferramentas](library/tools/README.md) | Watch, Context Mode, RTK e Headroom. Os executáveis de RTK e Headroom têm alvo Windows x64, e os servidores MCP só iniciam quando você os configura. |
| [Memória por projeto](skills/workflow/references/memoria-e-mapeamento.md) | Notas Markdown com índice SQLite FTS5 reconstruível. Requer Python 3.10+. |

Para expor Router e Unreal como plugins próprios no Claude Code, execute a partir da raiz do Workflow:

```powershell
claude plugin marketplace add (Resolve-Path ./library/gamedev).Path
claude plugin install router@awesome-gamedev-agent-skills
claude plugin install unreal@awesome-gamedev-agent-skills
```

## Quanto custa em tokens

Revisar mais custa mais, e o [benchmark reproduzível](docs/benchmark-tokens.md) mostra quanto. No cenário de exportar um cubo do Blender e conferir a importação no Unreal, com uma correção:

| Modo | Tokens estimados | Pareceres |
| --- | ---: | ---: |
| Manual com skills separadas | 14.306 | 2 |
| Workflow seletivo | 25.289 | 3 |
| Workflow em cadeia, com consulta sob demanda em todos os papéis | 17.239 | 13 |
| Workflow com revisão cruzada | 134.587 | 288 |

A cadeia com consulta sob demanda usa 20,5% mais tokens que o fluxo manual nesse cenário e mantém os 12 níveis de revisão. Em modelos locais, esse custo é tempo de máquina.

No Claude Code e no Codex, cada revisor é um subagente com custo próprio de arranque e de leitura de arquivos, que o benchmark não mede. Por isso a skill executa primeiro as verificações do projeto e pede, por padrão, uma única revisão sobre as alterações. A cadeia roda quando você pede: o crítico par de quem alterou artefatos e o crítico de entrega por último. Peça a cadeia completa para usar todos os níveis.

## Memória por projeto

Use `--memoria .workflow-memoria` na revisão local para consultar notas antes da execução e registrar o resultado ao final. As notas são arquivos Markdown que você pode abrir e editar; o índice é refeito a partir delas.

```powershell
python scripts/memoria.py --root .workflow-memoria buscar "stamina esquiva"
python scripts/memoria.py --root .workflow-memoria ler descobertas/stamina.md
```

A busca ignora acentos, aceita prefixos de quatro letras ou mais e deixa de fora notas que só coincidem em palavras comuns. O [roteiro de integração](skills/workflow/references/memoria-e-mapeamento.md) descreve a captura, a consulta e o mapeamento planejado de requisitos e código.

## Desenvolvimento

- `agents/` e `config/equipe.json` definem os agentes e a equipe de revisão local.
- `scripts/` contém a CLI, o gerenciamento dos modelos e a memória por projeto.
- `skills/workflow/` contém as instruções usadas pelos agentes.
- `library/` contém o material consultado sob demanda.

A suíte usa servidores simulados para testar revisão, perfis, memória e troca de modelos.

```sh
node --test scripts/revisao-local.test.mjs scripts/consumo.test.mjs
python -m unittest discover -s scripts
```

Relatos de problema e sugestões são bem-vindos nas [issues](https://github.com/IsaacICE44/workflow/issues). Ao relatar uma falha da revisão local, anexe o relatório JSON da execução.

## Licença

O conteúdo original do Workflow é distribuído sob a [licença MIT](LICENSE). Os componentes do [ECC](third-party/ecc/README.md) e do [Superpowers](third-party/superpowers/README.md) mantêm suas licenças e créditos.
