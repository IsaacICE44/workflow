# Workflow

**Chained review for Claude Code and Codex: 12 executor and critic pairs that only approve a delivery backed by evidence, and that also run on local models.**

[Português](README.md)

Coding assistants often say they are done without showing proof. Workflow puts a review team between the request and "done": your project's verification commands run before any model is called, a failed check blocks approval, and every verdict records the exact version it reviewed.

The agent instructions, the CLI messages and the detailed documentation are written in Brazilian Portuguese.

## What it solves

| Problem | How Workflow handles it |
| --- | --- |
| The model claims success without evidence | Profile checks run your project's commands and compare recorded measurements. A failed check blocks approval before any model call. |
| A single review misses defects | Twelve critics review in order, each one the full version. A critic that approves then helps with the fixes requested by the next level. |
| Paid models are expensive, or the code cannot leave the machine | The same team runs on `llama-server` with GGUF weights. With little VRAM, Workflow loads one model at a time. |
| Context is lost between runs | Per-project memory keeps decisions, findings and open items in Markdown and returns up to four relevant lines per query. |
| Generic skills do not know your engine | The game router picks instructions by engine and task, including Unreal and the Blender → Unreal pipeline. |

## Quick start

**Claude Code**

```sh
claude plugin marketplace add IsaacICE44/workflow
claude plugin install workflow@workflow --scope user
```

Open a new session or run `/reload-plugins`, then call `/workflow:workflow` with the expected result and how to verify it.

**Codex**

```sh
git clone https://github.com/IsaacICE44/workflow.git
cd workflow
codex plugin marketplace add .
codex plugin add workflow@workflow
```

**Local review CLI** (cloned repository, Node.js 20+, `llama-server` instances)

```sh
node scripts/revisao-local.mjs --listar
node scripts/revisao-local.mjs pedido.txt relatorio.json 3 --cadeia --perfil perfil.json --memoria .workflow-memoria
```

Local models return change proposals; you apply them to the project. See [local models](docs/modelos-locais.md) and [criteria and evidence](docs/revisao-por-criterios.md).

## What is included

- 24 [agents](agents): 12 executors and 12 critics, with short instructions that fit local model contexts.
- The main `workflow` skill and [12 development skills](third-party/superpowers/README.md).
- An [on-demand library](library/ecc/CATALOG.md) indexing 314 skills.
- [Game development skills](library/gamedev/README.md): 79 skills, a router and six Unreal skills.
- [Per-project memory](skills/workflow/references/memoria-e-mapeamento.md): Markdown notes with a rebuildable SQLite FTS5 index (Python 3.10+).

## Token cost

More review costs more tokens, and the [reproducible benchmark](docs/benchmark-tokens.md) shows how much. In the scenario with one correction, the manual flow used an estimated 14,306 tokens for 2 verdicts, and the chain with on-demand lookup used 17,239 tokens for 13 verdicts (20.5% more).

In Claude Code and Codex, each reviewer is a subagent with its own startup and file-reading cost, which the benchmark does not measure. The skill therefore runs the project's checks first and asks for a single review of the changes by default. The chain runs when you ask for it: the paired critic of each executor that changed something, then the delivery critic. Ask for the full chain to use every level.

## License

Original Workflow content is distributed under the [MIT license](LICENSE). [ECC](third-party/ecc/README.md) and [Superpowers](third-party/superpowers/README.md) components keep their own licenses and credits.
