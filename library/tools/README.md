# Ferramentas incluídas

No Claude Code, o Workflow liga duas ferramentas por conta própria. O servidor Context Mode incluído sobe com o plugin e requer Node.js 24.15 ou superior. Um hook passa os comandos de terminal pelo RTK quando ele está instalado na máquina. O Watch fica sob demanda. O Workflow não muda o proxy.

Se você também tem o plugin Context Mode instalado à parte, desative um dos dois para não manter dois servidores iguais.

| Componente | Quando usar | Como usar |
| --- | --- | --- |
| [Watch 0.3.2](watch/SKILL.md) | Analisar um vídeo pedido pelo usuário | Leia a skill e execute seus scripts via Python. A análise pode requerer ffmpeg, yt-dlp e um mecanismo de transcrição. |
| [Context Mode 2.1.10](context-mode/LICENSE) | Indexar ou filtrar grandes saídas e pesquisar trechos específicos | Já sobe com o plugin. Em outro cliente, aponte um cliente MCP stdio para `node <caminho>/context-mode/server.mjs`. |
| RTK | Reduzir saídas repetitivas de comandos Git e de desenvolvimento | Instale pela [distribuição oficial](https://github.com/rtk-ai/rtk). O hook do Workflow passa a usá-lo sem configuração. |
| Headroom | Comprimir logs ou dados extensos quando a saída filtrada ainda for grande | Instale com `uv tool install "headroom-ai[mcp]"` e configure um cliente MCP stdio para executar `headroom mcp serve`. |

O RTK e o Headroom não vêm mais no pacote. As cópias incluídas até a versão 1.11.1 somavam 34 MB e só serviam ao Windows x64.

## Créditos e distribuição

- [Watch](https://github.com/bradautomates/claude-video), Bradley Bonanno. [MIT](watch/LICENSE).
- [Context Mode](https://github.com/mksglu/context-mode), Mert Koseoglu. [Elastic License 2.0](context-mode/LICENSE).
