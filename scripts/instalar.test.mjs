import assert from 'node:assert/strict';
import { existsSync, lstatSync, rmSync, symlinkSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { install } from './instalar.mjs';

const pluginRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const pluginPath = pluginRoot.replace(/\\/g, '/');

async function fakeHome(...clients) {
  const home = await mkdtemp(join(tmpdir(), 'usuario-'));
  for (const client of clients) await mkdir(join(home, client), { recursive: true });
  return home;
}

test('instala as skills só nas IAs presentes, com os caminhos do plugin resolvidos', async () => {
  const home = await fakeHome('.cursor', '.qwen', '.config/goose');
  const report = install({ home });
  assert.equal(report.length, 3);
  assert.ok(existsSync(join(home, '.config', 'goose', 'skills', 'workflow', 'SKILL.md')));
  assert.ok(!existsSync(join(home, '.gemini')));

  const names = await readdir(join(home, '.cursor', 'skills'));
  assert.ok(names.includes('workflow') && names.includes('workflow-brainstorming'));
  assert.equal(names.length, (await readdir(join(pluginRoot, 'skills'))).length);

  const main = await readFile(join(home, '.cursor', 'skills', 'workflow', 'SKILL.md'), 'utf8');
  assert.match(main, /^name: workflow$/m);
  assert.ok(main.includes(`${pluginPath}/library/agentes/CATALOGO.md`));
  assert.ok(main.includes(`node "${pluginPath}/hooks/lembrar.mjs"`));
  assert.ok(!main.includes('../../docs/'));
  const games = await readFile(join(home, '.cursor', 'skills', 'workflow', 'references', 'jogos.md'), 'utf8');
  assert.ok(!games.includes('../../../'), 'referências relativas à pasta do plugin precisam virar caminho absoluto');
  assert.ok(main.includes('`workflow-brainstorming`'));
  assert.ok(!main.includes('../../library/'));

  const other = await readFile(join(home, '.qwen', 'skills', 'workflow-brainstorming', 'SKILL.md'), 'utf8');
  assert.match(other, /^name: workflow-brainstorming$/m);
  const script = await readFile(join(home, '.qwen', 'skills', 'workflow-executing-plans', 'scripts', 'task-done'), 'utf8');
  assert.ok(script.includes('../../workflow-subagent-driven-development/scripts'));
});

test('reinstalar não duplica, preserva pastas alheias e a remoção só tira o que é do Workflow', async () => {
  const home = await fakeHome('.cursor');
  const foreign = join(home, '.cursor', 'skills', 'workflow-brainstorming');
  await mkdir(foreign, { recursive: true });
  await writeFile(join(foreign, 'SKILL.md'), 'de outra origem');

  install({ home });
  const retired = join(home, '.cursor', 'skills', 'workflow-antiga');
  const dangling = join(home, '.cursor', 'skills', 'workflow-writing-plans');
  symlinkSync(join(home, '.workflow', 'skills', 'workflow-antiga'), retired, 'junction');
  rmSync(dangling, { recursive: true, force: true });
  symlinkSync(join(home, 'nao-existe'), dangling, 'junction');
  const [again] = install({ home });
  assert.throws(() => lstatSync(retired), /ENOENT/);
  assert.match(again, /workflow-writing-plans/);
  rmSync(dangling, { recursive: true, force: true });
  assert.match(again, /já existiam e foram mantidas: workflow-brainstorming/);
  assert.equal(await readFile(join(foreign, 'SKILL.md'), 'utf8'), 'de outra origem');
  assert.ok(lstatSync(join(home, '.cursor', 'skills', 'workflow')).isSymbolicLink());

  install({ home, remove: true });
  assert.deepEqual(await readdir(join(home, '.cursor', 'skills')), ['workflow-brainstorming']);
  assert.ok(!existsSync(join(home, '.workflow', 'skills')));
});

test('o instalador recusa uma pasta de destino que não criou', async () => {
  const home = await fakeHome('.cursor');
  await mkdir(join(home, '.workflow', 'skills'), { recursive: true });
  assert.throws(() => install({ home }), /não foi criada por este instalador/);
});
