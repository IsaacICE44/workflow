# Revisão por critérios e evidências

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

Use `--cadeia` na CLI de revisão local para aplicar os críticos em ordem, com o crítico de entrega por último. Com `--perfil`, entram só os críticos citados no perfil e o crítico par de cada executor selecionado; `--cadeia-completa` usa todos os níveis. Cada nível revisa o pacote completo com rigor crescente, incluindo código excedente. Os críticos anteriores colaboram como operadores quando há correções. O relatório registra a versão recebida, o parecer e as propostas dos operadores.

```powershell
node scripts/revisao-local.mjs pedido.txt relatorio.json 3 --cadeia --config local.json --perfil perfil.json
```

Use `--referencia arquivo.md` para separar material de consulta do pedido principal. Repita a opção para cada referência. Os críticos recebem o pedido, a entrega completa e um índice das fontes. Executores e críticos podem abrir as referências durante seu trabalho. Críticos também podem consultar o histórico integral. A devolução mais recente do mesmo crítico acompanha a nova tentativa. O campo `consumo` do relatório registra bytes por chamada e os contadores de tokens quando o servidor fornece `usage`.

O número limita as tentativas em cada nível. O modo local trabalha com propostas de mudança e com as evidências coletadas no início da execução. Depois de aplicar alterações no projeto, execute as verificações sobre os arquivos alterados. Se o pacote inteiro exceder o contexto de um modelo, a CLI registra o impasse.

Quando o comando de um critério reprova, o resultado é `impasse: verificação falhou`. Quando o comando não pôde ser iniciado, por exemplo porque o programa não está no `PATH`, o critério fica como `nao_executado` e o resultado é `impasse: verificação não pôde ser executada`. A `pasta` do perfil precisa ficar dentro da pasta do próprio perfil, e os arquivos de evidência, dentro da pasta do projeto.
