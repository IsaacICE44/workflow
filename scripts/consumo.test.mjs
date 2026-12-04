import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { MAIN, collect, format } from './consumo.mjs';

const call = (id, input, cacheWrite, cacheRead, output, model = 'modelo-a') => JSON.stringify({
  type: 'assistant',
  message: { id, model, usage: { input_tokens: input, cache_creation_input_tokens: cacheWrite, cache_read_input_tokens: cacheRead, output_tokens: output } },
});

test('agrupa por agente e conta cada resposta uma vez', async () => {
  const root = await mkdtemp(join(tmpdir(), 'consumo-'));
  const agents = join(root, 'projeto', 'sessao', 'subagents');
  await mkdir(agents, { recursive: true });

  await writeFile(join(root, 'projeto', 'sessao.jsonl'), [
    JSON.stringify({ type: 'user', message: { content: 'pedido' } }),
    call('m1', 10, 1000, 0, 50),
    'linha quebrada {"usage"',
  ].join('\n'));

  const repeatedResponse = call('r1', 2, 100, 0, 5);
  await writeFile(join(agents, 'agent-a.jsonl'), [repeatedResponse, repeatedResponse, call('r2', 2, 0, 100, 7)].join('\n'));
  await writeFile(join(agents, 'agent-a.meta.json'), JSON.stringify({ agentType: 'workflow:code-reviewer' }));
  await writeFile(join(agents, 'agent-b.jsonl'), call('r3', 4, 300, 0, 9, 'modelo-b'));
  await writeFile(join(agents, 'agent-b.meta.json'), JSON.stringify({ agentType: 'workflow:code-reviewer' }));
  await writeFile(join(agents, 'agent-c.jsonl'), call('r4', 1, 1, 1, 1));
  await writeFile(join(agents, 'agent-vazio.jsonl'), JSON.stringify({ type: 'user', message: {} }));

  const rows = await collect(root);
  const reviewer = rows.find(row => row.agente === 'workflow:code-reviewer');
  assert.deepEqual(reviewer, {
    agente: 'workflow:code-reviewer', execucoes: 2,
    arranque: 203, chamadas: 2, entrada: 254, saida: 11,
    modelos: { 'modelo-a': 1, 'modelo-b': 1 },
  });
  assert.equal(rows.find(row => row.agente === MAIN).entrada, 1010);
  assert.equal(rows.find(row => row.agente === 'desconhecido').execucoes, 1);
  assert.equal(rows.length, 3);
  assert.match(format(rows), /\| workflow:code-reviewer \| 2 \| 203 \|/);
});

test('caracteres de controle nos nomes não chegam ao terminal', () => {
  const table = format([{ agente: 'agente\u001b[31m\u0007', execucoes: 1, arranque: 1, chamadas: 1, entrada: 1, saida: 1, modelos: { 'modelo\u001b[0m': 1 } }]);
  assert.doesNotMatch(table.replaceAll('\n', ''), /[\u0000-\u001f\u007f]/);
  assert.match(table, /\| agente\[31m \| 1 \|/);
});

test('sem pasta informada, lê os transcripts de CLAUDE_CONFIG_DIR', async () => {
  const root = await mkdtemp(join(tmpdir(), 'consumo-'));
  await mkdir(join(root, 'projects', 'projeto'), { recursive: true });
  await writeFile(join(root, 'projects', 'projeto', 'sessao.jsonl'), call('m1', 10, 0, 0, 5));
  const { stdout } = await promisify(execFile)(process.execPath, [fileURLToPath(new URL('./consumo.mjs', import.meta.url)), '--json'],
    { env: { ...process.env, CLAUDE_CONFIG_DIR: root } });
  assert.deepEqual(JSON.parse(stdout).map(row => [row.agente, row.entrada]), [[MAIN, 10]]);
});
