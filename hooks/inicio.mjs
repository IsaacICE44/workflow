#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { memoryRoot } from '../scripts/memoria-local.mjs';

const pluginRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const manifest = readFileSync(join(pluginRoot, '.claude-plugin', 'plugin.json'), 'utf8').replace(/^﻿/, '');
const { version } = JSON.parse(manifest);

function readEvent() {
  try { return JSON.parse(readFileSync(0, 'utf8')); } catch { return {}; }
}

const noteCommand = `node "${join(pluginRoot, 'scripts', 'nota.mjs').replace(/\\/g, '/')}"`;
const root = memoryRoot(readEvent().cwd ?? process.cwd()).replace(/\\/g, '/');

console.log(JSON.stringify({
  systemMessage: `Workflow ${version} ativo. Ainda está em desenvolvimento, então podem ocorrer falhas. Vamos corrigi-las ao longo do desenvolvimento.`,
  hookSpecificOutput: {
    hookEventName: 'SessionStart',
    additionalContext: [
      'Workflow ativo. Em uma tarefa de projeto, carregue a skill workflow:workflow pela ferramenta de skills antes de agir, se o texto dela ainda não estiver na conversa.',
      'Escolha a skill, o agente ou o comando pela tabela de rotas dela e diga à pessoa, em uma linha, qual rota escolheu.',
      `Memória deste projeto: ${root}. As notas relacionadas a cada pedido chegam automaticamente.`,
      `Ao fechar uma decisão, descoberta ou pendência que valha para sessões futuras, grave-a com: ${noteCommand} <decisoes|descobertas|pendencias> "título" "resumo" "detalhes".`,
    ].join(' '),
  },
}));
