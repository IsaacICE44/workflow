# Modelos locais

Como configurar a equipe de revisão local do Workflow com `llama-server` e pesos GGUF.

A equipe padrão tem 24 agentes definidos em [agents](../agents): 12 executores e 12 críticos. O manifesto [config/equipe.json](../config/equipe.json) define os pares, a especialidade de cada executor e a capacidade de modelo de cada agente (`raciocinio`, `codigo` ou `visao`). Cada crítico avalia todas as contribuições, com mais profundidade a do seu par, e o relatório registra executor, crítico, critério, evidência, sugestão e a versão das entregas em cada rodada. Contribuições com pedidos de correção voltam para seus responsáveis.

Use Node.js 20+ e inicie as instâncias locais de `llama-server` com seus pesos GGUF. Os nomes de arquivo são ilustrativos.

```text
llama-server -m raciocinio.gguf --host 127.0.0.1 --port 8080 -c 16384
llama-server -m codigo.gguf --host 127.0.0.1 --port 8081 -c 16384
llama-server -m visao.gguf --host 127.0.0.1 --port 8082 -c 16384
node scripts/revisao-local.mjs --listar
node scripts/revisao-local.mjs pedido.txt relatorio.json 3
```

O `-c` do `llama-server` não muda o tamanho dos lotes. O Workflow monta os lotes pelo campo `contexto` de cada modelo, que vale 2048 por padrão. Para os lotes usarem a janela de 16384, declare `"contexto": 16384` em cada entrada de `modelos` na configuração passada com `--config`.

Uma configuração local, passada com `--config local.json`, troca endpoints, reatribui modelos e acrescenta agentes extras sem editar o script. Os endpoints precisam apontar para este computador (`127.0.0.1`, `localhost` ou `::1`).

```json
{
  "modelos": { "codigo": "http://127.0.0.1:8090" },
  "atribuicoes": { "planner": "codigo" },
  "extras": [
    { "papel": "critico", "arquivo": "critico-seguranca.md", "especialidade": "segurança", "modelo": "codigo", "ferramentas": ["Read", "Grep"] },
    { "nome": "documentador", "papel": "executor", "especialidade": "documentação", "modelo": "raciocinio", "instrucoes": "Documente a entrega." }
  ]
}
```

Com pouca memória de vídeo, deixe o Workflow carregar um modelo por vez. Informe `comando`, `arquivo` e `contexto` para cada modelo: o Workflow confere se o arquivo de pesos pode ser lido, inicia o `llama-server`, aguarda o `/health`, executa as chamadas daquele modelo e encerra o processo antes de carregar o próximo. Sem `comando`, o modelo aponta para um servidor que você já iniciou.

```json
{
  "modelos": {
    "raciocinio": { "url": "http://127.0.0.1:8080", "contexto": 4096, "arquivo": "D:/modelos/raciocinio.gguf",
      "comando": ["llama-server", "-m", "{arquivo}", "--port", "{porta}", "-c", "{contexto}", "-ngl", "99"] },
    "visao": { "url": "http://127.0.0.1:8082", "contexto": 4096, "imagens": true, "arquivo": "D:/modelos/visao.gguf",
      "comando": ["llama-server", "-m", "{arquivo}", "--mmproj", "D:/modelos/visao-mmproj.gguf", "--port", "{porta}", "-c", "{contexto}"] }
  }
}
```

Modelos com modo de raciocínio, como Qwen3 e Qwen3.5, gastam o limite de saída pensando e devolvem respostas vazias. Por padrão, o Workflow pede `enable_thinking: false` ao modelo; use `"pensar": true` para manter o raciocínio. Os GGUF baixados pelo Ollama ficam em `models/blobs` e podem ser usados diretamente em `arquivo`; o modelo de visão precisa também do projetor (`--mmproj`).

Os executores rodam em etapas que respeitam as dependências de `config/equipe.json`; dentro de cada etapa, as chamadas são agrupadas por modelo. Quando um executor é corrigido, os que dependem dele são reabertos. Cada crítico recebe as entregas em lotes que cabem no contexto do seu modelo. Instruções ou entregas que não cabem ficam registradas como pendências do orquestrador, e o relatório lista lotes, trechos truncados, itens resolvidos e itens abertos por rodada. `--imagem render.png` envia o render aos modelos marcados com `imagens`.

Cada chamada tem duas tentativas. Um lote com JSON inválido é dividido ao meio; um parecer que continua inválido vira pendência, e a rodada segue. Aprovações feitas sobre um trecho truncado de entrega não contam como aprovação, e uma aprovação final com trechos truncados aparece como "aprovado pelos críticos com trechos truncados". Antes de iniciar um motor, o Workflow recusa uma porta já ocupada; ao encerrar, finaliza a árvore de processos e espera a porta ficar livre. Ctrl-C também encerra o motor carregado.

Agentes de outros plugins instalados e ativos no Claude Code são lidos da própria instalação, sem cópia para o Workflow. `--instalados` lista os disponíveis, e `--incluir plugin:revisor` ou `--incluir "plugin:*"` os adiciona à equipe. Nomes com `reviewer`, `evaluator`, `analyzer`, `auditor`, `sanitizer`, `critic` ou `critico` entram como críticos e os demais como executores; `papeis` e `atribuicoes` na configuração ajustam papel e modelo.

Use um caminho de relatório novo a cada execução. Inclua objetivo, critérios de aceitação e evidências no pedido. A revisão local produz propostas. Os checks do perfil executam comandos configurados pelo projeto e registram os resultados. Para revisão visual, use `--imagem` com um modelo configurado para visão.
