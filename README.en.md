<div align="center">

<img src="docs/assets/banner.en.svg" alt="Workflow. From request to done, with proof." width="100%">

<br>

[![Tests](https://github.com/IsaacICE44/workflow/actions/workflows/testes.yml/badge.svg)](https://github.com/IsaacICE44/workflow/actions/workflows/testes.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Version 1.15.0](https://img.shields.io/badge/version-1.15.0-informational.svg)](https://github.com/IsaacICE44/workflow/releases/latest)

**[Quick start](#quick-start)** · **[How it works](#how-it-works)** · **[Review](#three-levels-of-review)** · **[What is included](#what-is-included)** · **[Português](README.md)**

</div>

<br>

Coding assistants often say they are done without showing proof. Workflow sits between the request and "done": you describe the expected result, it picks the right skill, agent or command, runs the project's checks and only then asks for a review.

It works for software, games and work without code, such as a report, a piece of research or a data analysis.

The agent instructions, the CLI messages and the detailed documentation are written in Brazilian Portuguese.

## How it works

<div align="center">
<img src="docs/assets/fluxo.en.svg" alt="Flow: request, route, execution, checks, single review and delivery with proof" width="100%">
</div>

1. **You describe the result.** You do not need to know the commands: the skill has a route table and tells you in one line which route it picked.
2. **Checks run first.** Tests, lint, build and the commands your project declares use no model. A failure goes straight back to be fixed.
3. **One review, of what changed.** A reviewer reads the changes and reports only what it can back with evidence.
4. **A chain of critics when you ask for it.** For deliveries that need more rigor, specialized critics review in order, with the delivery critic last.

## What it solves

| Problem | How Workflow handles it |
| --- | --- |
| The model claims success without evidence | Checks run your project's commands and compare recorded measurements. A failed check blocks approval, whatever the reviewers say. |
| You do not know which skill or command to use | The route table maps each situation to the right skill, agent or script, and a notice at session start reminds the assistant to load it. |
| Review spends too many tokens | The default is a single review of the changes. The chain of critics runs only on request, and a script measures real use per agent. |
| The code cannot leave the machine | The review team also runs on `llama-server` with GGUF weights. With little VRAM, Workflow loads one model at a time. |
| Context is lost between runs | Per-project memory keeps decisions, findings and open items in Markdown. In Claude Code, with Python 3.10+, a hook brings up to three related notes with each request; the search CLI returns up to four by default. The agent writes the notes with `scripts/nota.mjs`; nothing is captured automatically. |
| Generic skills do not know your engine | The game router picks instructions by engine and task, including Unreal and the Blender → Unreal pipeline. |

## Quick start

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

In Codex the plugin provides the skills. The `workflow:*` subagents exist only in Claude Code. Automatic route suggestions and automatic memory recall depend on Claude Code hooks. In Codex the skill reads the agent profiles as text.

**Other AIs: OpenCode, Copilot, Gemini, Antigravity, Qwen, Cursor, Windsurf, Continue, Kiro, Trae, Roo, Goose, Factory and Augment**

```sh
node scripts/instalar.mjs
```

The installer places the 13 skills in the `skills` folder of each of these clients found on the machine, with plugin paths resolved. There the skills are named `workflow` and `workflow-<name>`. Run it again after updating the plugin, and use `--remover` to uninstall.

Open a new session (or run `/reload-plugins` in Claude Code) and describe the expected result and how to verify it:

```text
/workflow:workflow Fix the login that fails with an uppercase e-mail. The authentication tests must pass.
```

## Three levels of review

| Level | When it runs | What it does |
| --- | --- | --- |
| Project checks | Always, before any verdict | Runs tests, lint, build and the declared commands. Uses no model. |
| Single review | By default | One reviewer reads the changes and reports problems with evidence. |
| Chain of critics | When you ask for it | The paired critic of each executor that changed something, then the delivery critic. Ask for the full chain to use every level. |

## Local review CLI

Requires the cloned repository, Node.js 20+ and `llama-server` instances. It uses the 12 executor and critic pairs.

```sh
node scripts/revisao-local.mjs --listar
node scripts/revisao-local.mjs pedido.txt relatorio.json 3 --cadeia --perfil perfil.json --memoria .workflow-memoria
```

Local models return change proposals; you apply them to the project. See [local models](docs/modelos-locais.md) and [criteria and evidence](docs/revisao-por-criterios.md).

## What is included

- The main [`workflow` skill](skills/workflow/SKILL.md), with the route table, and [12 development skills](third-party/superpowers/README.md).
- 142 agents written for Workflow: 33 [loaded agents](agents) (21 executors and specialized reviewers, 12 critics) and [109 on-demand specialists](library/agentes/CATALOGO.md) that only use context when called.
- An [on-demand library](library/ecc/CATALOG.md) indexing 314 skills.
- [External skills](library/externas/CATALOGO.md): 24 skills by other authors, reviewed before inclusion: Hallmark, 18 from Matt Pocock, 4 from Ponytail and Cloudflare's security-audit, all MIT. Impeccable was left out, and only those 18 Matt Pocock skills were included: the others write secrets, commit, push or open pull requests on their own, or depend on a configured issue tracker. See [what was left out](library/externas/CATALOGO.md#o-que-ficou-de-fora).
- A [second opinion script](scripts/segunda-opiniao.mjs) that asks Antigravity (Gemini) or Codex for a read-only review. The files you name are sent to the chosen service.
- [Game development skills](library/gamedev/README.md): 79 skills, a router and six Unreal skills.
- [Per-project memory](skills/workflow/references/memoria-e-mapeamento.md): Markdown notes with a rebuildable SQLite FTS5 index (Python 3.10+). In Claude Code, up to three related notes arrive with each request, without a command. The agent writes the notes with `scripts/nota.mjs`; nothing is captured automatically.
- A [usage meter](scripts/consumo.mjs) that shows real token use per agent type from Claude Code transcripts.

## Token cost

More review costs more tokens. In Claude Code, each reviewer is a subagent with its own startup and file-reading cost. In Codex, the review uses a native subagent when one is available; otherwise it runs in the conversation itself. That is why the default is a single review after the project's checks. To see real use on your machine:

```sh
node scripts/consumo.mjs
```

For the local CLI, the [reproducible benchmark](docs/benchmark-tokens.md) estimates the text sent in each mode. In the scenario with one correction, the manual flow used an estimated 14,306 tokens for 2 verdicts, the chain with the profile's critics and on-demand lookup used 13,114 tokens for 6 verdicts (8.3% less), and the full chain (`--cadeia-completa`) used 18,195 tokens for 13 verdicts (27.2% more).

## License

Original Workflow content is distributed under the [MIT license](LICENSE). [ECC](third-party/ecc/README.md), [Superpowers](third-party/superpowers/README.md) and the [external skills](library/externas/CATALOGO.md) keep their own licenses and credits.
