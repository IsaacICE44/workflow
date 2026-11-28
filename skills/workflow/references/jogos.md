# Roteiro para jogos

Identifique a engine, a plataforma e o comportamento que o jogador deve observar. Valide controles, transições de estado, saves e compatibilidade com clientes existentes conforme o escopo. Rode o jogo no alvo disponível. Em Android, siga as regras do projeto para exploração com ARTEMIS antes de escrever testes. No navegador e no desktop, confirme a interação real e os estados adjacentes.

O [catálogo de capacidades](capacidades.md) lista integrações opcionais para arte, HUD, playtest e entrega.

## Perfil de verificação local

Para uma rodada dedicada a um jogo, derive os critérios do GDD ou do pedido e associe cada um ao executor e ao crítico que conhecem o subsistema. Declare os checks automatizados no perfil, com comandos verificados e definidos pelo projeto. O Workflow coleta a saída e entrega aos críticos somente os critérios atribuídos. Consulte [a configuração do perfil](../../../README.md#revisão-por-critérios-e-evidências).

Na passagem Blender → Unreal, confira quais objetos entraram no FBX, a importação da Static Mesh, as dimensões no Unreal, os slots de material e o render de conferência. Registre caminhos e medições como evidência. Deixe ajustes artísticos e integração final sujeitos à aprovação prevista pelo projeto.
