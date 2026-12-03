#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pluginRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const manifest = readFileSync(join(pluginRoot, '.claude-plugin', 'plugin.json'), 'utf8').replace(/^﻿/, '');
const { version } = JSON.parse(manifest);

console.log(JSON.stringify({
  systemMessage: `Workflow ${version} ativo. Ainda está em desenvolvimento, então podem ocorrer falhas. Vamos corrigi-las ao longo do desenvolvimento.`,
  hookSpecificOutput: {
    hookEventName: 'SessionStart',
    additionalContext: 'Workflow ativo. Em uma tarefa de projeto, carregue a skill workflow:workflow pela ferramenta de skills antes de agir, se o texto dela ainda não estiver na conversa. '
      + 'Escolha a skill, o agente ou o comando pela tabela de rotas dela e diga à pessoa, em uma linha, qual rota escolheu.',
  },
}));
