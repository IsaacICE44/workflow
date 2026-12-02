#!/usr/bin/env node
// Mede o consumo real de tokens nos transcripts do Claude Code, por tipo de agente.
// Lê somente os contadores de uso de cada chamada; não imprime o conteúdo das conversas.
import { createReadStream } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

export const MAIN = 'sessão principal';

// Uma resposta do modelo ocupa várias linhas com o mesmo id e o mesmo uso: conta uma vez.
export async function summarize(lines) {
  const calls = new Map();
  for await (const line of lines) {
    if (!line.includes('"usage"')) continue;
    let entry;
    try { entry = JSON.parse(line); } catch { continue; }
    const message = entry.type === 'assistant' ? entry.message : null;
    if (!message?.usage || !message.id) continue;
    const { input_tokens = 0, cache_creation_input_tokens = 0, cache_read_input_tokens = 0, output_tokens = 0 } = message.usage;
    calls.set(message.id, {
      entrada: input_tokens + cache_creation_input_tokens + cache_read_input_tokens,
      saida: output_tokens, modelo: message.model,
    });
  }
  const list = [...calls.values()];
  if (!list.length) return null;
  return {
    chamadas: list.length,
    arranque: list[0].entrada,
    entrada: list.reduce((sum, call) => sum + call.entrada, 0),
    saida: list.reduce((sum, call) => sum + call.saida, 0),
    modelo: list.at(-1).modelo,
  };
}

const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
};

export async function collect(root) {
  const groups = new Map();
  const files = (await readdir(root, { recursive: true })).filter(file => file.endsWith('.jsonl'));
  for (const file of files) {
    const path = join(root, file);
    let type = MAIN;
    if (basename(dirname(path)) === 'subagents') {
      try {
        type = JSON.parse(await readFile(path.replace(/\.jsonl$/, '.meta.json'), 'utf8')).agentType ?? 'desconhecido';
      } catch { type = 'desconhecido'; }
    }
    const run = await summarize(createInterface({ input: createReadStream(path), crlfDelay: Infinity }));
    if (!run) continue;
    if (!groups.has(type)) groups.set(type, []);
    groups.get(type).push(run);
  }
  return [...groups].map(([agente, runs]) => {
    const models = {};
    for (const run of runs) models[run.modelo] = (models[run.modelo] ?? 0) + 1;
    return {
      agente, execucoes: runs.length,
      arranque: median(runs.map(run => run.arranque)),
      chamadas: median(runs.map(run => run.chamadas)),
      entrada: median(runs.map(run => run.entrada)),
      saida: median(runs.map(run => run.saida)),
      modelos: models,
    };
  }).sort((a, b) => b.execucoes - a.execucoes || a.agente.localeCompare(b.agente));
}

export function format(rows) {
  const number = value => value.toLocaleString('pt-BR');
  const lines = ['| Agente | Execuções | Arranque | Chamadas | Entrada | Saída | Modelos |', '| --- | ---: | ---: | ---: | ---: | ---: | --- |'];
  for (const row of rows) {
    const models = Object.entries(row.modelos).map(([model, count]) => `${model} ×${count}`).join(', ');
    lines.push(`| ${row.agente} | ${row.execucoes} | ${number(row.arranque)} | ${row.chamadas} | ${number(row.entrada)} | ${number(row.saida)} | ${models} |`);
  }
  lines.push('', 'Medianas por execução, em tokens. Arranque é a entrada da primeira chamada; entrada soma tokens novos, gravados em cache e lidos do cache.');
  return lines.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const filter = args.find(arg => arg.startsWith('--agente='))?.slice(9);
  const root = args.find(arg => !arg.startsWith('--')) ?? join(homedir(), '.claude', 'projects');
  try {
    let rows = await collect(root);
    if (filter) rows = rows.filter(row => row.agente.includes(filter));
    console.log(json ? JSON.stringify(rows, null, 2) : format(rows));
  } catch (error) {
    console.error('Uso: node scripts/consumo.mjs [pasta dos transcripts] [--agente=texto] [--json]\n' + error.message);
    process.exit(1);
  }
}
