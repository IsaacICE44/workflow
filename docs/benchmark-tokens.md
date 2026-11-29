# Benchmark de tokens

Comparamos um fluxo manual com três modos do Workflow. Todos receberam o mesmo pedido de exportar um cubo do Blender e verificar sua importação no Unreal. As quatro variantes receberam os mesmos trechos do roteador, da skill de criação de assets e da skill de Blueprint.

| Modo | Aprovação direta | Uma correção |
| --- | ---: | ---: |
| Manual com skills separadas | 8.100 tokens · 4 chamadas · 1 parecer | 14.306 tokens · 7 chamadas · 2 pareceres |
| Workflow seletivo | 16.672 tokens · 6 chamadas · 2 pareceres | 25.289 tokens · 9 chamadas · 3 pareceres |
| Workflow em cadeia | 45.494 tokens · 16 chamadas · 12 pareceres | 54.646 tokens · 19 chamadas · 13 pareceres |
| Workflow com revisão cruzada | 78.747 tokens · 24 chamadas · 144 pareceres | 134.587 tokens · 39 chamadas · 288 pareceres |

O fluxo manual usou o menor volume de texto. O modo seletivo consumiu 2,06 vezes o volume manual na aprovação direta e 1,77 vez com correção. Dentro do Workflow, o modo seletivo reduziu o volume em 78,8% e 81,2% frente à revisão cruzada. A cadeia reduziu em 42,2% e 59,4%, respectivamente.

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
