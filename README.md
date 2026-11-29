# Workflow

Workflow coordena execução e revisão de entregas de software e jogos no Claude Code e no Codex. Cada parecer aponta para a versão revisada, e o relatório reúne verificações, evidências e correções.

## Como funciona

| Recurso | O que o Workflow entrega |
| --- | --- |
| Cadeia de críticos | Cada nível revisa a versão completa. Depois de aprovar, o crítico passa a colaborar nas correções solicitadas pelo nível seguinte. |
| Revisão por critérios | O perfil seleciona os agentes e os checks da tarefa. O relatório registra saídas, falhas e pareceres. |
| Memória por projeto | O motor recupera notas Markdown relevantes e registra o resultado da execução. |
| Skills para jogos | O roteador seleciona instruções pela engine e pela tarefa, incluindo Unreal. |

```mermaid
flowchart LR
    A[Pedido e critérios] --> B[Executores e verificações]
    B --> C[Crítico ativo]
    C -->|Devolve com evidência| B
    C -->|Aprova a versão| D[Próximo crítico]
    D --> E[Relatório da entrega]
```

## Instalação

A versão atual é a **1.7.0**. Clone o repositório e abra o terminal na pasta do projeto.

```sh
git clone https://github.com/IsaacICE44/workflow.git
cd workflow
```

**Claude Code**

```sh
claude plugin marketplace add .
claude plugin install workflow@workflow --scope user
```

Depois de instalar, abra uma nova sessão ou execute `/reload-plugins`. Para invocação manual, use `/workflow:workflow`.

**Codex**

```sh
codex plugin marketplace add .
codex plugin add workflow@workflow
```

## Primeiro uso

Descreva o resultado esperado e como verificá-lo. Por exemplo, para um asset do Unreal, indique o nome da malha, as dimensões que ela deve ter depois da importação e as evidências esperadas. Use `modo foco` para receber atualizações de até três linhas e `sair do modo foco` para voltar ao formato padrão.

O comando abaixo lista os 24 agentes sem iniciar modelos. A execução local requer Node.js 20+ e [endpoints configurados](#configuração-dos-modelos-locais). Para usar a memória, instale também Python 3.10+ com SQLite FTS5.

```sh
node scripts/revisao-local.mjs --listar
```

## Configuração dos modelos locais

A equipe padrão tem 24 agentes definidos em [agents](agents): 12 executores e 12 críticos. O manifesto [config/equipe.json](config/equipe.json) define os pares, a especialidade de cada executor e a capacidade de modelo de cada agente (`raciocinio`, `codigo` ou `visao`). Cada crítico avalia todas as contribuições, com mais profundidade a do seu par, e o relatório registra executor, crítico, critério, evidência, sugestão e a versão das entregas em cada rodada. Contribuições com pedidos de correção voltam para seus responsáveis.

Use Node.js 20+ e inicie as instâncias locais de `llama-server` com seus pesos GGUF. Os nomes de arquivo são ilustrativos.

```text
llama-server -m raciocinio.gguf --host 127.0.0.1 --port 8080 -c 16384
llama-server -m codigo.gguf --host 127.0.0.1 --port 8081 -c 16384
llama-server -m visao.gguf --host 127.0.0.1 --port 8082 -c 16384
node scripts/revisao-local.mjs --listar
node scripts/revisao-local.mjs pedido.txt relatorio.json 3
```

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

Agentes de outros plugins instalados e ativos no Claude Code são lidos da própria instalação, sem cópia para o Workflow. `--instalados` lista os disponíveis, e `--incluir plugin:revisor` ou `--incluir "plugin:*"` os adiciona à equipe. Nomes com `reviewer`, `evaluator`, `analyzer`, `auditor` ou `sanitizer` entram como críticos e os demais como executores; `papeis` e `atribuicoes` na configuração ajustam papel e modelo.

Use um caminho de relatório novo a cada execução. Inclua objetivo, critérios de aceitação e evidências no pedido. A revisão local produz propostas. Os checks do perfil executam comandos configurados pelo projeto e registram os resultados. Para revisão visual, use `--imagem` com um modelo configurado para visão.

## Agentes incluídos

No Claude Code, o pacote disponibiliza 24 agentes próprios do Workflow: doze executores (planejamento, arquitetura, exploração, revisão de código, build, TDD, desempenho, acessibilidade, entrega e os três papéis 3D) e doze críticos. As instruções são curtas para caber no contexto de modelos locais.

## Skills incluídas

O Workflow incorpora [12 skills de desenvolvimento](third-party/superpowers/README.md), incluindo brainstorming, planejamento, depuração e verificação. As referências internas usam o namespace do Workflow.

## Biblioteca sob demanda

O [índice da biblioteca](library/ecc/CATALOG.md) referencia 314 skills incluídas na pasta library. Elas ficam disponíveis para leitura seletiva em clientes com acesso aos arquivos do plugin. O Workflow abre as instruções pertinentes à tarefa e delega quando a divisão de trabalho justificar o custo. Skills locais de outras origens e integrações podem ser usadas quando o cliente já as disponibiliza.

## Memória e mapeamento

Use `--memoria .workflow-memoria` na revisão local para consultar notas existentes e registrar o resultado da execução. O [roteiro de integração](skills/workflow/references/memoria-e-mapeamento.md) descreve as notas Markdown, a busca local e o mapeamento planejado de requisitos e código.

## Skills para jogos

O Workflow inclui o [catálogo de jogos](library/gamedev/README.md) com 79 skills, o [Router](library/gamedev/router/SKILL.md) e seis skills de Unreal. A skill principal consulta o Router para selecionar as instruções pertinentes à engine e à tarefa. A biblioteca preserva a [licença Apache 2.0](library/gamedev/LICENSE) e o [NOTICE](library/gamedev/NOTICE).

Para expor Router e Unreal como plugins próprios no Claude Code, registre o marketplace da cópia local e instale os dois pacotes. Execute estes comandos a partir da raiz do Workflow.

```powershell
claude plugin marketplace add (Resolve-Path ./library/gamedev).Path
claude plugin install router@awesome-gamedev-agent-skills
claude plugin install unreal@awesome-gamedev-agent-skills
```

## Ferramentas sob demanda

O pacote inclui [Watch, Context Mode, RTK e Headroom](library/tools/README.md). Os executáveis distribuídos de RTK e Headroom têm alvo Windows x64. A integração reaproveita os servidores já configurados no cliente ou permite apontar para os componentes incluídos. Os servidores MCP são iniciados quando configurados pelo usuário.

## Revisão por critérios e evidências

O modo `--perfil` usa os critérios do projeto para selecionar executores e críticos. O Workflow inclui as dependências dos executores selecionados e mantém a revisão cruzada disponível no modo padrão.

Salve um perfil de confiança com os critérios da tarefa. Por exemplo, para uma conferência de importação no Unreal:

```json
{
  "pasta": ".",
  "criterios": [
    {
      "id": "malha-unreal",
      "descricao": "A malha mede 100 cm em cada eixo e tem um slot M_Cubo.",
      "executor": "implementador-3d",
      "critico": "critico-implementacao-3d",
      "comando": ["python", "scripts/verificar_malha.py"]
    },
    {
      "id": "render",
      "descricao": "O render mostra o cubo centralizado com o material visível.",
      "executor": "revisor-visual-3d",
      "critico": "critico-visual-3d"
    }
  ]
}
```

O script `verificar_malha.py` no exemplo pertence ao projeto. Ele deve ler as medições reais, imprimir a evidência e retornar código diferente de zero quando um critério falhar. `pasta` é relativa ao arquivo do perfil. Ao informar `--perfil`, você autoriza a execução dos comandos declarados nesse arquivo. Os comandos rodam antes da primeira rodada, sem shell, e o relatório registra saída, código e estado.

```powershell
node scripts/revisao-local.mjs pedido.txt relatorio.json 3 --config local.json --perfil perfil.json --imagem render.png
```

O relatório lista os critérios, as verificações executadas e a revisão de cada par. Uma verificação que falha impede a aprovação. Nas rodadas seguintes, o Workflow reaproveita os pareceres de entregas idênticas e tenta novamente os pareceres inválidos. Os modelos locais devolvem propostas de alteração. Depois de aplicar uma proposta ao projeto, abra um novo relatório para executar os comandos sobre a versão atualizada.

Para validar uma medição já gravada, declare `evidencia` no critério, com arquivo JSON, caminho do campo e valor esperado. A cadeia bloqueia uma divergência antes de chamar modelos. O arquivo deve vir da verificação da versão em avaliação.

```json
{
  "id": "dimensoes",
  "descricao": "A malha importada mede 100 cm em cada eixo.",
  "executor": "implementador-3d",
  "critico": "critico-implementacao-3d",
  "evidencia": {
    "arquivo": "medicao-unreal.json",
    "campo": ["malha", "dimensoesCm"],
    "igual": [100, 100, 100]
  }
}
```

## Revisão em cadeia

Use `--cadeia` na CLI de revisão local para aplicar os críticos em ordem, com o crítico de entrega por último. Cada nível revisa o pacote completo com rigor crescente, incluindo código excedente. Os críticos anteriores colaboram como operadores quando há correções. O relatório registra a versão recebida, o parecer e as propostas dos operadores.

```powershell
node scripts/revisao-local.mjs pedido.txt relatorio.json 3 --cadeia --config local.json --perfil perfil.json
```

Use `--referencia arquivo.md` para separar material de consulta do pedido principal. Repita a opção para cada referência. Os críticos recebem o pedido, a entrega completa e um índice das fontes. Executores e críticos podem abrir as referências durante seu trabalho. Críticos também podem consultar o histórico integral. A devolução mais recente do mesmo crítico acompanha a nova tentativa. O campo `consumo` do relatório registra bytes por chamada e os contadores de tokens quando o servidor fornece `usage`.

O número limita as tentativas em cada nível. O modo local trabalha com propostas de mudança e com as evidências coletadas no início da execução. Depois de aplicar alterações no projeto, execute as verificações sobre os arquivos alterados. Se o pacote inteiro exceder o contexto de um modelo, a CLI registra o impasse.

## Benchmark de tokens

Veja a [comparação reproduzível](docs/benchmark-tokens.md) entre o fluxo manual com skills separadas e os modos seletivo, em cadeia e cruzado do Workflow.

## Desenvolvimento

- `agents/` e `config/equipe.json` definem os agentes e a equipe de revisão local.
- `scripts/` contém a CLI, o gerenciamento dos modelos e a memória por projeto.
- `skills/workflow/` contém as instruções usadas pelos agentes.
- `library/` contém o material consultado sob demanda.

A suíte usa servidores simulados para testar revisão, perfis, memória e troca de modelos.

```sh
node --test scripts/revisao-local.test.mjs
```

## Licença

O conteúdo original do Workflow é distribuído sob a [licença MIT](LICENSE). Os componentes do [ECC](third-party/ecc/README.md) e do [Superpowers](third-party/superpowers/README.md) mantêm suas licenças e créditos.
