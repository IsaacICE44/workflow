# Especialistas sob demanda

Perfis de especialista que o Workflow carrega só quando a tarefa pede. Para usar um, chame o agente `workflow:especialista` e informe no pedido o caminho do perfil.

## Linguagens e frameworks

| Perfil | Use para |
| --- | --- |
| [revisor-python](revisor-python.md) | Revisa código Python: tipos, exceções, idiomas da linguagem, gerenciamento de recursos e desempenho. |
| [revisor-typescript](revisor-typescript.md) | Revisa código TypeScript: segurança de tipos, código assíncrono, nulidade e configuração do compilador. |
| [revisor-javascript-node](revisor-javascript-node.md) | Revisa código JavaScript no Node.js: assincronia, fluxos, erros, módulos e uso do sistema de arquivos e da rede. |
| [revisor-go](revisor-go.md) | Revisa código Go: erros, goroutines, canais, contextos e idiomas da linguagem. |
| [revisor-rust](revisor-rust.md) | Revisa código Rust: posse, tempos de vida, tratamento de erros, `unsafe` e idiomas da linguagem. |
| [revisor-java-spring](revisor-java-spring.md) | Revisa código Java com Spring: camadas, transações, JPA, segurança e concorrência. |
| [revisor-kotlin-android](revisor-kotlin-android.md) | Revisa código Kotlin para Android e multiplataforma: corrotinas, ciclo de vida, Compose e arquitetura. |
| [revisor-swift-ios](revisor-swift-ios.md) | Revisa código Swift: concorrência, memória, semântica de valor e SwiftUI. |
| [revisor-csharp-dotnet](revisor-csharp-dotnet.md) | Revisa código C#: async, tipos anuláveis, descarte de recursos, LINQ e segurança. |
| [revisor-cpp](revisor-cpp.md) | Revisa código C++: segurança de memória, posse de recursos, concorrência e C++ moderno. |
| [revisor-php-laravel](revisor-php-laravel.md) | Revisa código PHP com Laravel: tipos, Eloquent, validação, filas e segurança. |
| [revisor-ruby-rails](revisor-ruby-rails.md) | Revisa código Ruby com Rails: Active Record, callbacks, segurança padrão e testes. |
| [revisor-react](revisor-react.md) | Revisa componentes React: hooks, renderização, limites entre servidor e cliente e acessibilidade. |
| [revisor-vue](revisor-vue.md) | Revisa código Vue: reatividade, Composition API, componentes, Pinia e roteamento. |
| [revisor-angular](revisor-angular.md) | Revisa código Angular: detecção de mudanças, RxJS, signals, injeção de dependência e formulários. |
| [revisor-nextjs](revisor-nextjs.md) | Revisa aplicações Next.js: componentes de servidor e cliente, cache, rotas, ações de servidor e desempenho. |
| [revisor-django](revisor-django.md) | Revisa código Django: ORM, migrações, DRF, configurações e segurança. |
| [revisor-fastapi](revisor-fastapi.md) | Revisa aplicações FastAPI: assincronia, dependências, modelos Pydantic, segurança e OpenAPI. |
| [revisor-flutter](revisor-flutter.md) | Revisa código Flutter: widgets, gerenciamento de estado, assincronia e desempenho. |
| [revisor-react-native](revisor-react-native.md) | Revisa aplicativos React Native: desempenho de listas, ponte nativa, navegação e diferenças entre plataformas. |
| [revisor-sql](revisor-sql.md) | Revisa consultas SQL escritas à mão: correção, desempenho e portabilidade entre bancos. |
| [revisor-shell](revisor-shell.md) | Revisa scripts Bash e PowerShell: citações, tratamento de erros, portabilidade e segurança. |

## Build por stack

| Perfil | Use para |
| --- | --- |
| [build-cpp-cmake](build-cpp-cmake.md) | Resolve erros de compilação, ligação e templates em C++ e problemas de configuração do CMake. |
| [build-java-gradle](build-java-gradle.md) | Resolve erros de compilação Java e de dependências em Maven e Gradle. |
| [build-rust-cargo](build-rust-cargo.md) | Resolve erros do compilador Rust, do verificador de empréstimos e do Cargo. |
| [build-go](build-go.md) | Resolve erros de `go build`, `go vet` e de módulos. |
| [build-ios-xcode](build-ios-xcode.md) | Resolve falhas de build do Xcode, do Swift Package Manager e de assinatura de código. |
| [build-android-gradle](build-android-gradle.md) | Resolve falhas de build Android: Gradle, plugin do Android, Kotlin, recursos e manifesto. |
| [build-frontend](build-frontend.md) | Resolve falhas de build em Vite, webpack, Next.js e outros empacotadores, incluindo hidratação. |
| [build-python-ambiente](build-python-ambiente.md) | Resolve falhas de instalação, de dependências e de ambiente em projetos Python. |
| [build-dotnet](build-dotnet.md) | Resolve falhas de `dotnet build`, de restauração do NuGet e de versões de framework. |

## Qualidade de código

| Perfil | Use para |
| --- | --- |
| [cacador-de-falhas-silenciosas](cacador-de-falhas-silenciosas.md) | Procura erros engolidos, valores de reserva que escondem defeitos e falhas que não chegam a quem precisa saber. |
| [analista-de-tipos](analista-de-tipos.md) | Avalia o desenho dos tipos: se representam os estados válidos e impedem os inválidos. |
| [revisor-de-comentarios](revisor-de-comentarios.md) | Confere se os comentários e a documentação no código estão corretos e ainda valem. |
| [revisor-de-commits](revisor-de-commits.md) | Revisa o diff preparado e redige a mensagem de commit no padrão do histórico do repositório. |
| [analista-de-cobertura](analista-de-cobertura.md) | Avalia se os testes de uma alteração exercitam o comportamento que mudou. |
| [revisor-de-api](revisor-de-api.md) | Revisa o desenho de APIs HTTP e de bibliotecas: contratos, erros, versões e compatibilidade. |
| [revisor-de-concorrencia](revisor-de-concorrencia.md) | Procura condições de corrida, impasses e uso incorreto de estado compartilhado. |
| [revisor-de-erros](revisor-de-erros.md) | Revisa como o código detecta, propaga e apresenta falhas. |
| [revisor-de-dependencias](revisor-de-dependencias.md) | Avalia dependências novas ou atualizadas: necessidade, manutenção, licença e risco. |
| [minerador-de-especificacao](minerador-de-especificacao.md) | Extrai de um código existente a especificação do que ele faz hoje, com requisitos e invariantes. |
| [migrador-de-versao](migrador-de-versao.md) | Planeja e executa a atualização de uma linguagem, de um framework ou de uma biblioteca para uma versão nova. |
| [revisor-de-observabilidade](revisor-de-observabilidade.md) | Revisa registros, métricas e rastros: se permitem entender uma falha em produção. |

## Infraestrutura e operação

| Perfil | Use para |
| --- | --- |
| [revisor-docker](revisor-docker.md) | Revisa Dockerfiles e arquivos Compose: tamanho, cache, segurança e reprodutibilidade. |
| [revisor-kubernetes](revisor-kubernetes.md) | Revisa manifestos e charts: recursos, sondas, segurança e atualização sem interrupção. |
| [revisor-ci-cd](revisor-ci-cd.md) | Revisa pipelines de integração e entrega: correção, tempo, segredos e permissões. |
| [revisor-de-infra-como-codigo](revisor-de-infra-como-codigo.md) | Revisa alterações em Terraform e similares junto com o plano: destruição, substituição e alcance do impacto. |
| [planejador-de-deploy](planejador-de-deploy.md) | Prepara o plano de implantação de uma mudança: ordem, verificação e caminho de volta. |
| [investigador-de-incidente](investigador-de-incidente.md) | Investiga uma falha em produção a partir de registros, métricas e mudanças recentes, e redige o relato. |
| [auditor-de-backup](auditor-de-backup.md) | Confere se os objetivos de recuperação estão sustentados por backups e testes de restauração. |
| [arquiteto-de-rede](arquiteto-de-rede.md) | Projeta redes domésticas, de laboratório e de pequenas empresas: endereçamento, segmentação, VPN e DNS. |
| [diagnosticador-de-rede](diagnosticador-de-rede.md) | Diagnostica problemas de conectividade, DNS, rotas e interfaces usando só comandos de leitura. |
| [revisor-de-custos-de-nuvem](revisor-de-custos-de-nuvem.md) | Analisa gastos de nuvem e de APIs e aponta o desperdício com estimativa de economia. |
| [revisor-de-configuracao](revisor-de-configuracao.md) | Revisa arquivos de configuração e variáveis de ambiente: coerência entre ambientes, padrões seguros e segredos. |

## Dados e IA

| Perfil | Use para |
| --- | --- |
| [engenheiro-de-pipeline-de-dados](engenheiro-de-pipeline-de-dados.md) | Constrói e corrige pipelines de dados: extração, transformação, carga, agendamento e reprocessamento. |
| [revisor-de-ml](revisor-de-ml.md) | Revisa código de treino, avaliação e inferência de modelos: reprodutibilidade, vazamento de dados e monitoramento. |
| [revisor-de-rag](revisor-de-rag.md) | Revisa sistemas de recuperação com geração: divisão dos textos, vetores, busca e avaliação. |
| [avaliador-de-prompts](avaliador-de-prompts.md) | Avalia e melhora prompts e instruções de agentes com casos de teste e critérios definidos. |
| [avaliador-de-agentes](avaliador-de-agentes.md) | Avalia a entrega de um agente em precisão, completude, clareza, utilidade e concisão, com evidência. |
| [revisor-de-qualidade-de-dados](revisor-de-qualidade-de-dados.md) | Confere um conjunto de dados antes do uso: completude, validade, unicidade e coerência. |
| [construtor-de-dashboard](construtor-de-dashboard.md) | Constrói painéis de dados com as métricas certas, a consulta conferida e a leitura clara. |
| [estatistico](estatistico.md) | Escolhe e aplica o teste ou o modelo estatístico adequado e explica o que o resultado permite afirmar. |
| [coletor-de-dados](coletor-de-dados.md) | Coleta dados públicos de páginas e APIs de forma repetível, respeitando os termos e os limites do site. |
| [modelador-de-dados](modelador-de-dados.md) | Desenha o esquema de dados de um sistema: entidades, relações, chaves, restrições e evolução. |

## Segurança e conformidade

| Perfil | Use para |
| --- | --- |
| [modelador-de-ameacas](modelador-de-ameacas.md) | Levanta as ameaças a um sistema ou a uma funcionalidade antes da implementação, com as medidas para cada uma. |
| [auditor-de-segredos](auditor-de-segredos.md) | Procura chaves, senhas e tokens no código, na configuração e no histórico do repositório. |
| [revisor-de-privacidade](revisor-de-privacidade.md) | Revisa o tratamento de dados pessoais: coleta, finalidade, retenção, acesso e direitos do titular. |
| [revisor-de-autenticacao](revisor-de-autenticacao.md) | Revisa login, sessão, tokens, recuperação de senha e controle de acesso. |
| [auditor-de-licencas](auditor-de-licencas.md) | Confere as licenças do código e das dependências diante da forma de distribuição do projeto. |
| [revisor-de-contratos-inteligentes](revisor-de-contratos-inteligentes.md) | Revisa contratos em Solidity e similares: reentrância, aritmética, controle de acesso e oráculos. |
| [preparador-de-codigo-aberto](preparador-de-codigo-aberto.md) | Prepara um projeto para publicação aberta: remove segredos e referências internas e monta a documentação básica. |

## Jogos e 3D

| Perfil | Use para |
| --- | --- |
| [designer-de-gameplay](designer-de-gameplay.md) | Desenha e documenta mecânicas de jogo: regras, estados, entradas, retorno ao jogador e casos de borda. |
| [balanceador-de-jogo](balanceador-de-jogo.md) | Ajusta números de jogo, como dano, vida, custo, tempo e economia, com planilha e simulação. |
| [revisor-de-blueprints-unreal](revisor-de-blueprints-unreal.md) | Revisa Blueprints: organização, desempenho, referências e separação entre lógica e apresentação. |
| [revisor-unreal-cpp](revisor-unreal-cpp.md) | Revisa código C++ do Unreal: reflexão, coleta de lixo, replicação e convenções da engine. |
| [revisor-unity](revisor-unity.md) | Revisa projetos Unity: scripts C#, ciclo de vida, alocações, serialização e organização de cenas e prefabs. |
| [revisor-godot](revisor-godot.md) | Revisa projetos Godot: GDScript ou C#, árvore de cenas, sinais e recursos. |
| [otimizador-de-jogo](otimizador-de-jogo.md) | Encontra e corrige gargalos de quadro, de memória e de carregamento em jogos, com medição antes e depois. |
| [designer-de-fases](designer-de-fases.md) | Planeja fases e encontros: fluxo, ritmo, ensino das mecânicas e dificuldade. |
| [revisor-de-assets-3d](revisor-de-assets-3d.md) | Confere modelos 3D antes da importação: escala, eixos, topologia, UVs, materiais e nomes. |
| [tecnico-de-animacao](tecnico-de-animacao.md) | Prepara e confere esqueletos, pesos, animações e máquinas de estado para a engine. |
| [designer-de-audio-de-jogo](designer-de-audio-de-jogo.md) | Planeja o áudio de um jogo: eventos sonoros, mixagem, variação e uso de memória. |
| [testador-de-jogo](testador-de-jogo.md) | Planeja e executa testes de jogo: roteiros, casos de borda, reprodução de defeitos e regressão. |
| [revisor-de-shaders](revisor-de-shaders.md) | Revisa shaders e materiais: correção visual, custo por pixel e compatibilidade entre plataformas. |
| [designer-de-interface-de-jogo](designer-de-interface-de-jogo.md) | Desenha menus e HUD: hierarquia da informação, navegação por controle e legibilidade. |
| [revisor-de-multijogador](revisor-de-multijogador.md) | Revisa código de jogo em rede: autoridade, replicação, previsão e resistência a trapaça. |
| [roteirista-de-jogo](roteirista-de-jogo.md) | Escreve narrativa, diálogos e textos de jogo coerentes com o mundo, com os personagens e com a mecânica. |

## Produto e design

| Perfil | Use para |
| --- | --- |
| [gerente-de-produto](gerente-de-produto.md) | Transforma uma ideia em documento de requisitos: problema, público, escopo, critérios de aceitação e métricas. |
| [pesquisador-de-usuarios](pesquisador-de-usuarios.md) | Planeja pesquisas com usuários e sintetiza entrevistas, respostas e chamados em achados com evidência. |
| [critico-de-design](critico-de-design.md) | Avalia telas e fluxos em usabilidade, hierarquia visual, consistência e clareza. |
| [redator-de-interface](redator-de-interface.md) | Escreve e revisa textos de interface: botões, mensagens de erro, estados vazios e avisos. |
| [arquiteto-de-design-system](arquiteto-de-design-system.md) | Organiza tokens, componentes e regras de uso de um design system e audita o que já existe. |
| [revisor-de-responsividade](revisor-de-responsividade.md) | Confere interfaces em larguras e dispositivos diferentes: quebras, rolagem, toque e legibilidade. |
| [analista-de-metricas-de-produto](analista-de-metricas-de-produto.md) | Define e analisa métricas de produto: funil, retenção, ativação e experimentos. |
| [designer-de-movimento](designer-de-movimento.md) | Define e implementa animações de interface com propósito, duração e curva adequadas e bom desempenho. |

## Texto, pesquisa e negócio

| Perfil | Use para |
| --- | --- |
| [redator-tecnico](redator-tecnico.md) | Escreve artigos, tutoriais e guias técnicos claros, com exemplos que funcionam. |
| [revisor-de-texto](revisor-de-texto.md) | Revisa textos em português: clareza, correção, concisão e coerência, preservando a voz de quem escreveu. |
| [tradutor](tradutor.md) | Traduz textos e interfaces entre português e outros idiomas, preservando sentido, tom e termos técnicos. |
| [revisor-academico](revisor-academico.md) | Avalia trabalhos acadêmicos: pergunta, método, resultados, conclusões e normas de citação. |
| [revisor-de-literatura](revisor-de-literatura.md) | Faz levantamento bibliográfico sistemático: busca, seleção, leitura e síntese com as lacunas do tema. |
| [redator-de-apresentacao](redator-de-apresentacao.md) | Monta o roteiro e os slides de uma apresentação a partir do material e do público. |
| [estrategista-de-marketing](estrategista-de-marketing.md) | Planeja campanhas e lançamentos: público, posicionamento, canais, mensagens e calendário. |
| [especialista-em-seo](especialista-em-seo.md) | Audita páginas e sites para busca: indexação, estrutura, conteúdo, dados estruturados e desempenho. |
| [analista-de-concorrencia](analista-de-concorrencia.md) | Compara produtos concorrentes em recursos, preço, público e posicionamento, com fonte para cada dado. |
| [analista-financeiro](analista-financeiro.md) | Monta e confere orçamentos, projeções, fluxo de caixa e análises de variação. |
| [redator-de-propostas](redator-de-propostas.md) | Escreve propostas comerciais, projetos para editais e documentos de escopo. |
| [organizador-de-reunioes](organizador-de-reunioes.md) | Prepara pautas e transforma anotações ou transcrições em ata com decisões, responsáveis e prazos. |
| [professor](professor.md) | Explica um assunto ou um trecho de código no nível de quem pergunta, com exemplos e conferência do entendimento. |
| [planejador-de-estudos](planejador-de-estudos.md) | Monta um plano de estudo para um objetivo e um prazo, com materiais, prática e revisão. |
