#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { memoryRoot } from '../scripts/memoria-local.mjs';

const pluginRoot = dirname(dirname(fileURLToPath(import.meta.url)));

function readJson(read) {
  try { return JSON.parse(read().replace(/^\uFEFF/, '')); } catch { return {}; }
}

const { version } = readJson(() => readFileSync(join(pluginRoot, '.claude-plugin', 'plugin.json'), 'utf8'));
const event = readJson(() => readFileSync(0, 'utf8'));
const cwd = typeof event.cwd === 'string' && event.cwd ? event.cwd : process.cwd();
const root = memoryRoot(cwd).replace(/\\/g, '/');
const noteCommand = `node "${join(pluginRoot, 'scripts', 'nota.mjs').replace(/\\/g, '/')}" --raiz "${root}"`;

console.log(JSON.stringify({
  systemMessage: `Workflow${version ? ' ' + version : ''} ativo. Ainda está em desenvolvimento, então podem ocorrer falhas. Vamos corrigi-las ao longo do desenvolvimento.`,
  hookSpecificOutput: {
    hookEventName: 'SessionStart',
    additionalContext: [
      'Workflow ativo. Em uma tarefa de projeto, carregue a skill workflow:workflow pela ferramenta de skills antes de agir, se o texto dela ainda não estiver na conversa.',
      'Escolha a skill, o agente ou o comando pela tabela de rotas dela e diga à pessoa, em uma linha, qual rota escolheu.',
      `Memória deste projeto: ${root}. As notas relacionadas a cada pedido chegam automaticamente.`,
      `Ao fechar uma decisão, descoberta ou pendência que valha para sessões futuras, grave-a com: ${noteCommand} <decisoes|descobertas|pendencias> 'título' 'resumo' 'detalhes'. Use aspas simples nos textos.`,
    ].join(' '),
  },
}));
