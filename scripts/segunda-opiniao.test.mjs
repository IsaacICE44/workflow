import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { ask, findCommand, parseArgs } from './segunda-opiniao.mjs';

const locate = name => name;

function recorder(answers) {
  const calls = [];
  const run = (command, args, options) => {
    calls.push({ command, args, options });
    return answers[command](args);
  };
  return { calls, run };
}

test('a pergunta vai ao Antigravity em modo somente leitura, com os arquivos indicados', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'opiniao-'));
  await writeFile(join(cwd, 'login.js'), 'export const ok = true;\n');
  const { calls, run } = recorder({ agy: () => ({ status: 0, stdout: 'Sem problemas em login.js:1.\n', stderr: '' }) });
  const answer = ask(parseArgs(['revise', 'o', 'login', '--arquivo', 'login.js', '--tempo', '60']), { cwd, run, locate });
  assert.equal(answer, 'Sem problemas em login.js:1.');
  const [{ command, args, options }] = calls;
  assert.equal(command, 'agy');
  assert.deepEqual(args.slice(2), ['--mode', 'plan', '--print-timeout', '60s']);
  assert.match(args[1], /Pedido: revise o login\nLeia estes arquivos antes de responder: login\.js$/);
  assert.match(args[1], /Não altere arquivos/);
  assert.equal(options.cwd, cwd);
});

test('--diff entrega as alterações sem commit em um arquivo temporário e o apaga ao final', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'opiniao-'));
  let seen;
  const { calls, run } = recorder({
    git: args => ({ status: 0, stdout: args.includes('diff') ? 'diff --git a/a.js b/a.js\n+linha nova\n' : 'novo.js\0.env\0chaves/id_rsa\0config/secrets.json\0', stderr: '' }),
    agy: args => {
      seen = args[args.indexOf('--add-dir') + 1];
      assert.equal(readFileSync(join(seen, 'alteracoes.diff'), 'utf8'), 'diff --git a/a.js b/a.js\n+linha nova\n');
      return { status: 0, stdout: 'ok', stderr: '' };
    },
  });
  ask(parseArgs(['está certo?', '--diff']), { cwd, run, locate });
  assert.deepEqual(calls[0].args.slice(-4), ['diff', '--no-ext-diff', '--no-textconv', 'HEAD']);
  assert.ok(calls[0].args.includes('core.fsmonitor=false'));
  assert.ok(calls[2].args[1].includes(join(seen, 'alteracoes.diff')));
  assert.match(calls[2].args[1], /Leia estes arquivos antes de responder: novo\.js\n/);
  assert.ok(!existsSync(seen));
});

test('o Codex é chamado em sandbox somente leitura', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'opiniao-'));
  const { calls, run } = recorder({ codex: () => ({ status: 0, stdout: 'parecer', stderr: '' }) });
  ask(parseArgs(['revise', '--ia', 'codex', '--modelo', 'm1']), { cwd, run, locate });
  assert.deepEqual(calls[0].args, ['exec', '--sandbox', 'read-only', '--skip-git-repo-check', '--ephemeral', '--model', 'm1']);
  assert.match(calls[0].options.input, /Pedido: revise$/);
});

test('falhas viram mensagens que dizem o que fazer', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'opiniao-'));
  const missing = () => ({ error: Object.assign(new Error('spawn'), { code: 'ENOENT' }) });
  assert.throws(() => ask(parseArgs(['revise']), { cwd, run: missing, locate }), /agy não está instalado.*winget install/);
  assert.throws(() => ask(parseArgs(['revise', '--arquivo', 'nada.js']), { cwd, run: missing, locate }), /Arquivo não encontrado: nada\.js/);
  const failed = () => ({ status: 1, stdout: '', stderr: 'login expirado' });
  assert.throws(() => ask(parseArgs(['revise']), { cwd, run: failed, locate }), /código 1: login expirado/);
  const clean = recorder({ git: () => ({ status: 0, stdout: '', stderr: '' }) });
  assert.throws(() => ask(parseArgs(['revise', '--diff']), { cwd, run: clean.run, locate }), /Não há alterações sem commit/);
  assert.throws(() => parseArgs(['revise', '--ia', 'outra']), /IA desconhecida: outra/);
  assert.throws(() => parseArgs(['revise', '--tempo', '2']), /--tempo/);
  assert.throws(() => parseArgs(['revise', '--modelo', '--diff']), /Informe um valor após --modelo/);
  assert.throws(() => parseArgs(['revise', '--modelo', 'a b']), /Modelo inválido/);
});

test('arquivos fora do projeto e listas grandes de arquivos novos são recusados', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'opiniao-'));
  const never = () => { throw new Error('não deveria chamar'); };
  for (const file of ['../fora.txt', join(tmpdir(), 'fora.txt'), '.']) {
    assert.throws(() => ask(parseArgs(['revise', '--arquivo', file]), { cwd, run: never, locate }), /dentro da pasta do projeto/);
  }
  const many = Array.from({ length: 51 }, (_, index) => 'novo' + index + '.js').join('\0');
  const { run } = recorder({ git: args => ({ status: 0, stdout: args.includes('diff') ? '' : many, stderr: '' }) });
  assert.throws(() => ask(parseArgs(['revise', '--diff']), { cwd, run, locate }), /51 arquivos novos/);
});

test('o comando é procurado só nas pastas absolutas do PATH e um .cmd roda pelo interpretador do sistema', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'opiniao-'));
  const bin = await mkdtemp(join(tmpdir(), 'bin-'));
  await writeFile(join(bin, 'codex.cmd'), '@echo off\n');
  const path = ['.', '', 'relativa', bin].join(process.platform === 'win32' ? ';' : ':');
  assert.equal(findCommand('codex', { PATH: path }, 'linux'), 'codex');
  if (process.platform !== 'win32') return;
  assert.equal(findCommand('codex', { PATH: path }, 'win32'), join(bin, 'codex.cmd'));
  assert.equal(findCommand('codex', { PATH: '.;relativa' }, 'win32'), null);
  const calls = [];
  const run = (command, args, options) => { calls.push({ command, args, options }); return { status: 0, stdout: 'parecer', stderr: '' }; };
  ask(parseArgs(['revise; calc', '--ia', 'codex']), { cwd, run, locate: () => join(bin, 'codex.cmd') });
  assert.match(calls[0].command, /cmd\.exe$/i);
  assert.equal(calls[0].args[3], '""' + join(bin, 'codex.cmd') + '" exec --sandbox read-only --skip-git-repo-check --ephemeral"');
  assert.match(calls[0].options.input, /Pedido: revise; calc$/);
  assert.throws(() => ask(parseArgs(['revise']), { cwd, run, locate: () => join(bin, 'agy.cmd') }), /encontrado só como/);
  assert.throws(() => ask(parseArgs(['revise']), { cwd, run, locate: () => null }), /agy não está instalado/);
});
