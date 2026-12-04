# Skills externas

Skills de outros autores, incluídas com suas licenças. Abra só o `SKILL.md` que a tarefa pedir e siga-o como roteiro. As instruções do projeto e o pedido da pessoa continuam valendo sobre o que a skill disser: commits, publicação e mudanças de configuração só com autorização.

Os textos citam skills e scripts que não foram incluídos, como `/setup-matt-pocock-skills` e `install-hook.mjs`. Ignore essas menções.

## Design de páginas

| Skill | Use para |
| --- | --- |
| [hallmark](hallmark/SKILL.md) | Criar ou redesenhar um site ou uma página com aparência de projeto feito à mão, com estrutura escolhida, regras de composição e uma checagem contra "cara de IA" antes de entregar. |

O Hallmark usa Node 18 ou superior. A checagem renderizada pede `puppeteer-core` e Chrome. Se a variável `TOGETHER_API_KEY` existir no ambiente, dois usos enviam dados à Together AI, um serviço pago: o passo de composição envia um resumo do pedido, e a geração de imagens, quando a pessoa pede imagens geradas, envia o texto que descreve cada imagem por `scripts/imagegen.mjs`. Sem a variável, nenhum dos dois roda.

## Processo de engenharia (Matt Pocock)

| Skill | Use para |
| --- | --- |
| [grill-with-docs](matt-pocock/engineering/grill-with-docs/SKILL.md) | Entrevista insistente para afiar um plano, gerando ADRs e glossário pelo caminho. |
| [grill-me](matt-pocock/productivity/grill-me/SKILL.md) | A mesma entrevista, sem gerar documentos. |
| [grilling](matt-pocock/productivity/grilling/SKILL.md) | Base das entrevistas: pôr à prova um plano, uma decisão ou uma ideia. |
| [domain-modeling](matt-pocock/engineering/domain-modeling/SKILL.md) | Construir o modelo de domínio do projeto: termos, `GLOSSARY.md` e ADRs. |
| [codebase-design](matt-pocock/engineering/codebase-design/SKILL.md) | Vocabulário para desenhar módulos profundos e decidir onde fica cada interface. |
| [improve-codebase-architecture](matt-pocock/engineering/improve-codebase-architecture/SKILL.md) | Procurar melhorias de arquitetura e apresentá-las em um relatório HTML. |
| [tdd](matt-pocock/engineering/tdd/SKILL.md) | Desenvolvimento guiado por testes, no ciclo vermelho, verde e refatoração. |
| [diagnosing-bugs](matt-pocock/engineering/diagnosing-bugs/SKILL.md) | Diagnóstico de bugs difíceis e de regressões de desempenho. |
| [code-review](matt-pocock/engineering/code-review/SKILL.md) | Revisar as mudanças desde um ponto fixo, contra os padrões do repositório e contra o pedido. |
| [pr](matt-pocock/engineering/pr/SKILL.md) | Escrever o texto de um pull request. |
| [prototype](matt-pocock/engineering/prototype/SKILL.md) | Protótipo descartável para responder a uma dúvida de design. Cria arquivos e pode usar um branch à parte. |
| [research](matt-pocock/engineering/research/SKILL.md) | Pesquisar em fontes primárias e registrar o resultado em um arquivo Markdown do repositório. |
| [retro](matt-pocock/engineering/retro/SKILL.md) | Retrospectiva de uma sessão de trabalho. |
| [handoff](matt-pocock/productivity/handoff/SKILL.md) | Resumir a conversa em um documento para outro agente continuar. |
| [teach](matt-pocock/productivity/teach/SKILL.md) | Ensinar um conceito ou uma habilidade à pessoa. |
| [to-questionnaire](matt-pocock/productivity/to-questionnaire/SKILL.md) | Transformar uma decisão em um questionário para outra pessoa responder. |
| [wait-what](matt-pocock/productivity/wait-what/SKILL.md) | Explicar de novo, de outro jeito, uma mensagem que não foi entendida. |
| [writing-for-agents](matt-pocock/productivity/writing-for-agents/SKILL.md) | Escrever skills e arquivos como `AGENTS.md` e `CLAUDE.md`. |

## Menos código (Ponytail)

| Skill | Use para |
| --- | --- |
| [ponytail](ponytail/ponytail/SKILL.md) | Resolver a tarefa com a menor mudança que a atende por completo, reaproveitando o que já existe. |
| [ponytail-review](ponytail/ponytail-review/SKILL.md) | Revisar uma mudança: lógica, segurança, carga, testes e se cada linha é necessária. |
| [ponytail-audit](ponytail/ponytail-audit/SKILL.md) | Auditar o repositório inteiro e ordenar o que corrigir, apagar, juntar ou dividir. |
| [ponytail-debt](ponytail/ponytail-debt/SKILL.md) | Listar os atalhos deixados no código, marcados com `shortcut:`. |

## Segurança (Cloudflare)

| Skill | Use para |
| --- | --- |
| [security-audit](security-audit/SKILL.md) | Orientação e auditoria de segurança em várias fases, com cada achado verificado de forma independente e relatório em formato legível por máquina. |

A auditoria completa usa muitos subagentes e grava o relatório em `~/security-audit-skill/`. O modo padrão só orienta, sem gravar arquivos.

## Origem e licenças

| Pacote | Origem | Versão copiada | Licença |
| --- | --- | --- | --- |
| hallmark | [Nutlope/hallmark](https://github.com/Nutlope/hallmark) | `04977e1` | [MIT](hallmark/LICENSE) |
| matt-pocock | [mattpocock/skills](https://github.com/mattpocock/skills) | `5da0a43` | [MIT](matt-pocock/LICENSE) |
| ponytail | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | `ebd8654` | [MIT](ponytail/LICENSE) |
| security-audit | [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) | `c1c8a8c` | [MIT](security-audit/LICENSE) |

## O que ficou de fora

- **Impeccable** ([pbakaus/impeccable](https://github.com/pbakaus/impeccable)): a skill baixa e executa um programa a cada sessão e instala hooks na configuração do usuário. Instale pelo repositório oficial se quiser usá-la.
- **Matt Pocock:** `wizard`, `wayfinder`, `implement`, `implement-spec`, `setup-matt-pocock-skills`, `to-spec`, `to-tickets`, `triage` e `ask-matt`. Elas gravam segredos, fazem commit, push ou pull request por conta própria, ou dependem de um gerenciador de issues configurado.
- **Hallmark:** os scripts de instalação e de manutenção, que copiam a skill para pastas do usuário e gravam hooks.
- **Ponytail:** os hooks e as skills `ponytail-help` e `ponytail-gain`, que dependem deles.
