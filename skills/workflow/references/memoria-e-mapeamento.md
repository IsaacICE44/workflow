# Memória e mapeamento do projeto

## Memória do Workflow

Use uma pasta de memória por projeto. As notas Markdown podem ser abertas e editadas num editor de texto. O SQLite serve de índice de busca reconstruível. Os registros de execução incluem links para as notas relacionadas.

```powershell
node scripts/revisao-local.mjs pedido.txt relatorio.json 3 --memoria .workflow-memoria
python scripts/memoria.py --root .workflow-memoria buscar "stamina esquiva"
```

Antes de trabalhar, pesquise decisões relacionadas à tarefa. Abra as notas relevantes com `ler`. A busca devolve até quatro linhas com título, resumo e caminho. Ela ignora acentos, aceita prefixos de quatro letras ou mais e omite notas que só coincidem em palavras comuns. Use `--relevancia 0` para listar também essas notas e `--` antes de uma consulta que comece com hífen. Os assuntos aparecem antes dos registros de resposta em `resultados/`. A CLI de revisão anexa os resumos encontrados e, ao concluir, registra o estado e o caminho do relatório. Use `registrar` para gravar decisões explícitas, descobertas e pendências com uma referência à evidência. Guarde o vault no projeto ou em um diretório de trabalho escolhido pelo usuário.

## Memória automática no Claude Code

O plugin consulta a memória a cada pedido e inclui até três notas relacionadas, com título, resumo e caminho. Palavras comuns são ignoradas, e uma nota só entra quando tem pelo menos dois termos do pedido (`--termos 2`). A pasta é `.workflow-memoria` na raiz do projeto, quando ela existe. Nos demais casos, o plugin usa uma pasta por projeto em `~/.workflow-memoria`. A raiz do projeto é a pasta com `.git` mais próxima acima da pasta atual. Defina `WORKFLOW_MEMORIA` para apontar outra pasta. Sem Python 3.10 ou superior, a consulta é ignorada.

Grave uma nota a partir da pasta do projeto:

```sh
node <pasta do plugin>/scripts/nota.mjs decisoes "Limite de tentativas do login" "O login bloqueia após cinco tentativas." "Decidido com o time em 02/12."
```

As categorias são `decisoes`, `descobertas`, `pendencias` e `resultados`. Uma nota com o mesmo título substitui a anterior. O agente grava quando uma decisão, descoberta ou pendência vale para sessões futuras. O plugin não captura a conversa inteira.

## Mapeamento entre documentos e código

O mapa próprio do Workflow ainda está pendente. Sua função será ligar requisitos do GDD, notas, arquivos e símbolos, com a fonte de cada relação. Identifique quais relações foram extraídas das fontes e quais foram inferidas. Consulte um grafo externo quando o projeto já o disponibilizar.

## Navegação e impacto no código

O índice de código próprio do Workflow ainda está pendente. O índice deve permitir busca de símbolos, dependências e análise de impacto. Até o índice estar integrado, use busca local e confirme as relações nos arquivos e testes. No Unreal, valide os vínculos de Blueprint, reflexão e assets com o editor e as evidências do projeto.

## Implementação

Mantenha o motor em JavaScript sobre Node.js, como a CLI atual. O módulo de memória usa Python e SQLite FTS5. Para indexar código, selecione uma biblioteca de parsing licenciada para redistribuição e mantenha o esquema, as consultas e a integração sob controle do Workflow. Preserve licenças e avisos de atribuição dos componentes incorporados.
