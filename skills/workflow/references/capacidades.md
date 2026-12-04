# Catálogo de capacidades

Verifique quais recursos estão instalados, habilitados e autenticados no cliente da sessão. Este catálogo reúne as capacidades identificadas no ambiente original, agrupadas por etapa. As etapas valem para software, jogos e trabalhos sem código.

| Etapa | Skills | Plugins e ferramentas |
| --- | --- | --- |
| Ideia, mecânicas e plano | brainstorming, writing-plans, executing-plans. prototype, blueprint, product-lens, intent-driven-development, loop-design-check | Figma, FigJam, GitHub, Linear, Jira, Confluence, Google Drive |
| Exploração e implementação | repo-scan, codebase-onboarding, change-impact, coding-standards, git-workflow, architecture-decision-records, error-handling, documentation-lookup | Git, GitHub e busca web para documentação da engine |
| Orquestração e revisão | using-git-worktrees, subagent-driven-development, requesting-code-review, receiving-code-review | Agentes do cliente, memória do Workflow (`scripts/nota.mjs` e os hooks do plugin) e Context Mode |
| Engine e plataforma | cpp-coding-standards, cpp-testing, dotnet-patterns, csharp-testing, typescript-patterns, vite-patterns, python-patterns, python-testing, rust-patterns, rust-testing, android-clean-architecture, kotlin-patterns, swiftui-patterns | Engine e ferramentas locais da stack identificada |
| Arte, personagens, animação e trailer | imagegen, fal:fal-gamedev, fal:character-design, fal:fal-media, fal:fal-regenerate-3d, fal:cinematography, fal:storytelling, blender-motion-state-inspection, motion-foundations, motion-patterns, animation-performance, video-editing, remotion-video-creation, hyperframes | fal, ImageGen, Blender local e Watch |
| HUD, menus e controles | design-system, frontend-design-direction, figma:figma-generate-design, figma:figma-design-to-code, figma:figma-use, figma:figma-implement-motion, figma:figma-shaders, gestures, accessibility, frontend-a11y, i18n-sync | Figma, navegador, controle de desktop |
| Playtest, bugs e desempenho | systematic-debugging, test-driven-development, verification-before-completion. browser-qa, e2e-testing, playwright-cli, break-ui, windows-desktop-e2e, benchmark, latency-critical-systems, verification-loop | ARTEMIS e ADB no Android, navegador e controle de desktop nos demais alvos |
| Serviços online e dados | backend-patterns, api-design, contract-first, postgres-patterns, redis-patterns, database-migrations, docker-patterns, security-review | GitHub, Codex Security para revisão defensiva e ferramentas locais de serviços e banco |
| Pesquisa, texto e apresentação | deep-research, research-ops, market-research, scientific-thinking-literature-review, exa-search, article-writing, brand-voice, content-engine, frontend-slides, investor-materials | Busca web, Google Drive e documentos do cliente |
| Dados, rotina e automação | dashboard-builder, knowledge-ops, automation-audit-ops, google-workspace-ops, email-ops | Planilhas, e-mail e agenda conectados ao cliente |
| Entrega e divulgação | deployment-patterns, production-audit, delivery-gate, sites:sites, marketing-campaign, fal:marketing, seo | GitHub, Sites e Lovable para páginas e protótipos web |

O [catálogo de jogos](../../../library/gamedev/README.md) inclui 79 skills para 12 engines, o [Router](../../../library/gamedev/router/SKILL.md) e a [coleção Unreal](../../../library/gamedev/skills/unreal). O Workflow consulta essa biblioteca sob demanda.

O acesso a arquivos, contas e dispositivos depende da sessão.
