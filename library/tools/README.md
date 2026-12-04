# Ferramentas de contexto

No Claude Code, um hook do Workflow passa os comandos de terminal pelo RTK quando ele está instalado na máquina. O Watch vem no pacote e fica sob demanda. O Context Mode, o RTK e o Headroom são instalados à parte.

| Componente | Quando usar | Como usar |
| --- | --- | --- |
| [Watch 0.3.2](watch/SKILL.md) | Analisar um vídeo pedido pelo usuário | Leia a skill e execute seus scripts via Python. A análise pode requerer ffmpeg, yt-dlp e um mecanismo de transcrição. |
| Context Mode | Indexar ou filtrar grandes saídas e pesquisar trechos específicos | Instale o [plugin oficial](https://github.com/mksglu/context-mode). O Workflow não traz mais uma cópia, para não subir dois servidores iguais. |
| RTK | Reduzir saídas repetitivas de comandos Git e de desenvolvimento | Instale pela [distribuição oficial](https://github.com/rtk-ai/rtk). O hook do Workflow passa a usá-lo sem configuração. |
| Headroom | Comprimir logs ou dados extensos quando a saída filtrada ainda for grande | Instale com `uv tool install "headroom-ai[mcp]"` e configure um cliente MCP stdio para executar `headroom mcp serve`. |

O RTK, o Headroom e o Context Mode não vêm mais no pacote. As cópias de RTK e Headroom incluídas até a versão 1.11.1 somavam 34 MB e só serviam ao Windows x64, e a do Context Mode saiu na 1.13.1.

## Créditos e distribuição

- [Watch](https://github.com/bradautomates/claude-video), Bradley Bonanno. [MIT](watch/LICENSE).
