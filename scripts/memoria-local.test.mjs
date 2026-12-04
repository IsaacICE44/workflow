import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { memoryRoot } from './memoria-local.mjs';

const pluginRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const noteScript = join(pluginRoot, 'scripts', 'nota.mjs');
const recallHook = join(pluginRoot, 'hooks', 'lembrar.mjs');
const startHook = join(pluginRoot, 'hooks', 'inicio.mjs');

function run(script, args, { input = '', memory, cwd } = {}) {
  const env = { ...process.env };
  delete env.WORKFLOW_MEMORIA;
  if (memory) env.WORKFLOW_MEMORIA = memory;
  return spawnSync(process.execPath, [script, ...args], { input, encoding: 'utf8', env, cwd });
}

test('a pasta de memória fica no projeto quando existe e na pasta do usuário nos demais casos', async () => {
  const project = await mkdtemp(join(tmpdir(), 'projeto-'));
  const outside = memoryRoot(project, {});
  assert.ok(outside.startsWith(join(homedir(), '.workflow-memoria')));
  assert.equal(memoryRoot(project, {}), outside);

  await mkdir(join(project, '.workflow-memoria'));
  assert.equal(memoryRoot(project, {}), join(project, '.workflow-memoria'));
  assert.equal(memoryRoot(project, { WORKFLOW_MEMORIA: project }), project);
});

test('uma subpasta usa a memória da raiz do projeto', async () => {
  const repository = await mkdtemp(join(tmpdir(), 'repositorio-'));
  const nested = join(repository, 'src', 'modulo');
  await mkdir(join(repository, '.git'));
  await mkdir(nested, { recursive: true });
  assert.equal(memoryRoot(nested, {}), memoryRoot(repository, {}));

  await mkdir(join(repository, '.workflow-memoria'));
  assert.equal(memoryRoot(nested, {}), join(repository, '.workflow-memoria'));
});

test('uma nota gravada volta como contexto no pedido relacionado', async () => {
  const memory = join(await mkdtemp(join(tmpdir(), 'memoria-')), 'notas');

  const empty = run(recallHook, [], { memory, input: JSON.stringify({ prompt: 'qual limite de tentativas do login' }) });
  assert.equal(empty.status, 0);
  assert.equal(empty.stdout, '');

  const saved = run(noteScript, ['decisoes', 'Limite de tentativas do login', 'O login bloqueia após cinco tentativas.', 'Decidido com o time.'], { memory });
  assert.equal(saved.status, 0, saved.stderr);
  assert.match(saved.stdout, /decisoes\/limite-de-tentativas-do-login\.md/);
  assert.ok(existsSync(join(memory, 'decisoes', 'limite-de-tentativas-do-login.md')));

  const recalled = run(recallHook, [], { memory, input: JSON.stringify({ prompt: '/workflow:workflow qual o limite de tentativas do login?' }) });
  assert.equal(recalled.status, 0, recalled.stderr);
  const context = JSON.parse(recalled.stdout).hookSpecificOutput;
  assert.equal(context.hookEventName, 'UserPromptSubmit');
  assert.match(context.additionalContext, /O login bloqueia após cinco tentativas\./);

  const unrelated = run(recallHook, [], { memory, input: JSON.stringify({ prompt: 'como faço para atualizar o texto do botão de ajuda da página inicial' }) });
  assert.equal(unrelated.status, 0, unrelated.stderr);
  assert.equal(unrelated.stdout, '');

  const short = run(recallHook, [], { memory, input: JSON.stringify({ prompt: 'ok' }) });
  assert.equal(short.stdout, '');
});

test('a nota recusa categoria desconhecida', () => {
  const refused = run(noteScript, ['ideias', 'Título', 'Resumo']);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /Uso:/);
});

test('o início da sessão informa a memória e o comando de nota', async () => {
  const memory = await mkdtemp(join(tmpdir(), 'memoria-'));
  const started = run(startHook, [], { memory, input: '{}' });
  assert.equal(started.status, 0, started.stderr);
  const reply = JSON.parse(started.stdout);
  assert.match(reply.systemMessage, /^Workflow \d+\.\d+\.\d+ ativo/);
  assert.equal(reply.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.match(reply.hookSpecificOutput.additionalContext, /workflow:workflow/);
  assert.match(reply.hookSpecificOutput.additionalContext, /nota\.mjs/);
});

test('uma pasta de memória acima da raiz do repositório não é usada', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'acima-'));
  const repository = join(parent, 'clonado');
  await mkdir(join(parent, '.workflow-memoria'));
  await mkdir(join(repository, '.git'), { recursive: true });
  await mkdir(join(repository, 'src'));
  assert.ok(memoryRoot(join(repository, 'src'), {}).startsWith(join(homedir(), '.workflow-memoria')));
  const loose = join(parent, 'solto');
  await mkdir(loose);
  assert.ok(memoryRoot(loose, {}).startsWith(join(homedir(), '.workflow-memoria')));
});

test('a nota aceita a pasta de memória indicada e recusa detalhes grandes demais', async () => {
  const memory = join(await mkdtemp(join(tmpdir(), 'memoria-')), 'indicada');
  const saved = run(noteScript, ['--raiz', memory, 'pendencias', 'Revisar o cache', 'Falta medir o cache de imagens.']);
  assert.equal(saved.status, 0, saved.stderr);
  assert.ok(existsSync(join(memory, 'pendencias', 'revisar-o-cache.md')));
  const large = run(noteScript, ['--raiz', memory, 'pendencias', 'Grande', 'Resumo.', 'x'.repeat(20001)]);
  assert.equal(large.status, 1);
  assert.match(large.stderr, /20000 caracteres/);
});
