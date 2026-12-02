# Benchmark de tokens

Comparamos um fluxo manual com três modos do Workflow. Todos receberam o mesmo pedido de exportar um cubo do Blender e verificar sua importação no Unreal. As quatro variantes receberam os mesmos trechos do roteador, da skill de criação de assets e da skill de Blueprint.

| Modo | Aprovação direta | Uma correção |
| --- | ---: | ---: |
| Manual com skills separadas | 8.100 tokens · 4 chamadas · 1 parecer | 14.306 tokens · 7 chamadas · 2 pareceres |
| Workflow seletivo | 16.672 tokens · 6 chamadas · 2 pareceres | 25.289 tokens · 9 chamadas · 3 pareceres |
| Workflow em cadeia | 40.453 tokens · 16 chamadas · 12 pareceres | 48.585 tokens · 19 chamadas · 13 pareceres |
| Workflow em cadeia com consulta sob demanda | 13.066 tokens · 17 chamadas · 12 pareceres | 17.239 tokens · 21 chamadas · 13 pareceres |
| Workflow com revisão cruzada | 78.747 tokens · 24 chamadas · 144 pareceres | 134.587 tokens · 39 chamadas · 288 pareceres |

O fluxo manual usou o menor volume de texto. O modo seletivo consumiu 2,06 vezes o volume manual na aprovação direta e 1,77 vez com correção. Dentro do Workflow, o modo seletivo reduziu o volume em 78,8% e 81,2% frente à revisão cruzada. A cadeia reduziu em 48,6% e 63,9%, e a cadeia com consulta sob demanda em 83,4% e 87,2%.

## Cadeia com referências sob demanda

Esta tabela registra as medições feitas em versões anteriores da cadeia. Para a configuração da segunda linha, o script hoje imprime 40.453 e 48.585 tokens, os valores da tabela acima.

| Configuração da cadeia | Aprovação direta | Uma correção |
| --- | ---: | ---: |
| Versão publicada anterior | 45.494 tokens · 16 chamadas | 54.646 tokens · 19 chamadas |
| Histórico sob demanda, referências no pedido | 40.603 tokens · 16 chamadas | 48.680 tokens · 19 chamadas |
| Histórico e referências sob demanda | 20.540 tokens · 17 chamadas | 28.279 tokens · 21 chamadas |

A configuração com referências sob demanda reduziu 54,9% e 48,2% em relação aos resultados publicados anteriormente. Os três fluxos mantêm 12 pareceres no primeiro cenário e 13 no segundo. O servidor simulado pede uma referência no segundo nível. As chamadas extras correspondem à consulta, que se repete após uma devolução nesse nível. Na linha de comando, separe os trechos em arquivos e passe cada um com `--referencia`.

### Referências sob demanda para executores e críticos

| Cenário | Manual | Cadeia com consulta sob demanda em todos os papéis |
| --- | ---: | ---: |
| Aprovação direta | 8.100 | 13.066 |
| Uma correção | 14.306 | 17.239 |

O cenário com correção caiu de 28.279 para 17.239 tokens estimados. A cadeia ainda usa 20,5% mais tokens que o fluxo manual nesse cenário e preserva os 12 níveis.

### Detecção de falhas

Com o mesmo modelo local, cache desativado e a mesma instrução de revisão para ambos, comparei uma chamada por caso. O fluxo manual recebeu os trechos de skills no pedido e a revisão compacta recebeu o índice das fontes. Nos quatro casos sintéticos, os dois prompts detectaram dimensões incorretas e material incorreto, aprovaram a entrega correta e deixaram passar uma câmera extra no FBX. O servidor contou 7.121 tokens no conjunto manual e 2.193 no compacto. Essa medição cobre apenas a chamada de revisão em cada caso.

Adicionei verificação objetiva de evidência JSON para bloquear a discrepância independentemente do parecer. Os testes da CLI barraram as três falhas com zero chamadas ao modelo e comprovaram que uma evidência correta segue para a revisão. A confiabilidade depende da origem e da atualidade da medição fornecida pelo projeto.

### Tentativa de execução com modelo real

A comparação ponta a ponta usou o mesmo servidor local de inferência, o mesmo peso GGUF, contexto de 8.192 tokens e uma RTX 5060 Laptop. O pedido e os trechos de skills eram os mesmos. As duas estratégias trabalharam sobre propostas. O executável de linha de comando do Unreal estava presente, mas o Blender não foi localizado e o asset não foi exportado, importado ou renderizado.

Na primeira tentativa, o fluxo manual consumiu 8.804 tokens em quatro chamadas e bloqueou por falta de evidências reais. A cadeia consumiu 6.515 tokens em três chamadas e parou antes do primeiro crítico por truncamento da entrega 3D. O orçamento máximo de saída dos executores da cadeia foi ampliado de 900 para 1.400 tokens, respeitando o tamanho do contexto, e a rodada foi repetida.

Na repetição, os quatro executores completaram suas propostas e o primeiro crítico bloqueou a entrega.

| Fluxo | Chamadas | Entrada | Saída | Tokens totais | Tempo | Pico de VRAM |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Manual | 4 | 7.667 | 1.137 | 8.804 | 21,34 s | 6.649 MiB |
| Workflow | 5 | 8.528 | 2.726 | 11.254 | 45,93 s | 6.649 MiB |

O fluxo manual identificou a falta de medição e render. O crítico do Workflow tratou 1 m e 100 cm como valores diferentes e afirmou que a exportação ocorreu sem que houvesse evidência dessa execução. O bloqueio impediu a aprovação, mas a justificativa estava errada. A rodada parou no primeiro crítico. Os números comparam o consumo até o bloqueio nos dois fluxos.

### Medida com modelo local

Uma chamada do primeiro crítico foi repetida no mesmo modelo local, com contexto de 4.096 tokens e cache desativado. A GPU foi uma RTX 5060 Laptop.

| Entrada | Tokens de entrada informados pelo servidor | Processamento da entrada | Tempo total | Pico de VRAM da GPU |
| --- | ---: | ---: | ---: | ---: |
| Referências no pedido | 1.863 | 913 ms | 2,43 s | 6.485 MiB |
| Referências sob demanda | 562 | 262 ms | 1,76 s | 6.483 MiB |

As duas respostas foram limitadas a 96 tokens e atingiram esse limite. Esta medição compara custo de processamento de uma chamada, sem avaliar o parecer ou o tempo total da cadeia com modelos reais.

## Método

- O fluxo manual chama planejamento, implementação, conferência visual e revisão. Quando há devolução, repete implementação, conferência visual e revisão.
- Os três modos do Workflow executam pela CLI. O modo em cadeia usa o perfil do cubo para escolher executores e mantém a hierarquia completa de críticos.
- Um servidor local simula respostas determinísticas. No cenário com correção, o revisor exige que apenas o cubo seja selecionado para exportação.
- A medição soma o texto de entrada e saída, com estimativa de três bytes UTF-8 por token. Exclui imagens, custos de API, cache e metadados de protocolo.
- O comparador manual usa trechos das mesmas skills em chamadas separadas. A medição cobre o custo da orquestração em um cenário controlado. Qualidade dos pareceres, instalação dos plugins separados e comportamento com modelos reais exigem ensaios próprios.

## Reproduzir

Na raiz do repositório, execute:

```sh
node scripts/benchmark-tokens.mjs
```

A saída JSON inclui chamadas, pareceres, estimativas de entrada e saída e a contagem exata de bytes de texto.

## Consumo real no Claude Code

O benchmark acima estima o texto da CLI local. No Claude Code, cada agente tem também um custo de arranque (instruções do sistema, ferramentas e skills instaladas) e reenvia o contexto a cada chamada. Para medir esse consumo nos transcripts da sua máquina:

```sh
node scripts/consumo.mjs
node scripts/consumo.mjs --agente=workflow --json
```

O script lê os contadores de uso de `~/.claude/projects` (ou da pasta informada) e mostra, por tipo de agente, as medianas de arranque, chamadas, entrada e saída. Ele não lê nem imprime o conteúdo das conversas. Use poucas execuções como indício, não como média.

Os cenários executados pela CLI incluem caminhos de arquivo no texto medido. Por isso o total varia cerca de 0,1% conforme a pasta em que o repositório está. O fluxo manual não varia.
