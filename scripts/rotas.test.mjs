import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const pluginRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const hook = join(pluginRoot, 'hooks', 'lembrar.mjs');

async function suggest(prompt) {
  const memory = join(await mkdtemp(join(tmpdir(), 'rotas-')), 'vazia');
  const result = spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ prompt }), encoding: 'utf8', env: { ...process.env, WORKFLOW_MEMORIA: memory },
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput.additionalContext : '';
}

test('o pedido recebe a rota certa sem comando', async () => {
  assert.match(await suggest('o login está dando erro quando o e-mail tem maiúsculas'), /workflow:systematic-debugging/);
  assert.match(await suggest('quero um relatório a partir da planilha de vendas'), /workflow:analista-de-dados/);
  assert.match(await suggest('precisamos atualizar a documentação da API'), /workflow:documentador/);
  assert.match(await suggest('reveja tudo o que foi feito no projeto'), /workflow:code-reviewer/);
  assert.match(await suggest('o personagem do jogo atravessa a parede no Unreal'), /roteador de jogos/);
});

test('linguagens e áreas indicam o perfil de especialista pelo caminho', async () => {
  const context = await suggest('revisar a segurança do endpoint de upload em Python');
  assert.match(context, /workflow:revisor-seguranca/);
  const profile = /perfil (\S+revisor-python\.md)/.exec(context)?.[1];
  assert.ok(profile && existsSync(profile), context);
  assert.match(await suggest('preciso traduzir esse texto para inglês'), /tradutor\.md/);
});

test('pedido sem relação com as rotas não recebe nada', async () => {
  assert.equal(await suggest('bom dia, tudo bem com você hoje?'), '');
  assert.equal(await suggest('ok'), '');
});

test('cada rota é uma expressão válida e cada perfil citado existe', async () => {
  const table = JSON.parse(await readFile(join(pluginRoot, 'config', 'rotas.json'), 'utf8'));
  for (const item of [...table.rotas, ...table.especialistas]) assert.doesNotThrow(() => new RegExp(item.padrao));
  for (const item of table.especialistas) {
    assert.ok(existsSync(join(pluginRoot, 'library', 'agentes', item.perfil + '.md')), item.perfil);
  }
});
