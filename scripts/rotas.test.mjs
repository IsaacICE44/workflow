import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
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

test('skills externas e segunda opinião entram pelas palavras do pedido', async () => {
  assert.match(await suggest('quero uma landing page para o produto'), /library\/externas\/hallmark\/SKILL\.md/);
  assert.match(await suggest('me entreviste até o plano ficar claro'), /grill-with-docs\/SKILL\.md/);
  assert.match(await suggest('faça uma auditoria de segurança completa do repositório'), /security-audit\/SKILL\.md/);
  assert.match(await suggest('peça uma segunda opinião ao Gemini sobre esse código'), /scripts\/segunda-opiniao\.mjs/);
});

test('o catálogo de skills externas lista cada skill incluída e cada pacote tem licença', async () => {
  const folder = join(pluginRoot, 'library', 'externas');
  const catalog = await readFile(join(folder, 'CATALOGO.md'), 'utf8');
  const skills = (await readdir(folder, { recursive: true })).filter(path => basename(path) === 'SKILL.md').map(path => path.replace(/\\/g, '/'));
  assert.equal(skills.length, 24);
  for (const skill of skills) assert.ok(catalog.includes('(' + skill + ')'), skill);
  for (const link of catalog.matchAll(/\]\(((?!https:)[^)]+)\)/g)) assert.ok(existsSync(join(folder, link[1])), link[1]);
  for (const name of ['hallmark', 'matt-pocock', 'ponytail', 'security-audit']) assert.ok(existsSync(join(folder, name, 'LICENSE')), name);
});

test('palavras comuns não puxam rotas sem relação com o pedido', async () => {
  const cases = [
    ['adicione tratamento de erro no formulário de login', /systematic-debugging/],
    ['inserir quebra de linha no texto do rodapé', /systematic-debugging/],
    ['compilar uma lista de clientes para a reunião de sexta', /build-error-resolver/],
    ['melhore os gráficos do jogo na Unreal', /analista-de-dados/],
    ['qual o cargo dele na empresa nova?', /revisor-rust/],
    ['atualize o link para example.net na página', /csharp/],
    ['preciso exportar o lançamento da versão 2', /marketing/],
    ['integre a API do Gemini no aplicativo', /segunda-opiniao/],
    ['troque para outro modelo de embeddings', /segunda-opiniao/],
    ['faça verificação detalhada de falhas e melhoras', /systematic-debugging/],
  ];
  for (const [prompt, unwanted] of cases) assert.doesNotMatch(await suggest(prompt), unwanted, prompt);
});

test('entre várias rotas, ficam as mais específicas', async () => {
  const context = await suggest('quero revisar e corrigir a injeção no banco de dados');
  assert.match(context, /workflow:revisor-banco-de-dados/);
  assert.match(context, /workflow:revisor-seguranca|seção Revisão/);
  assert.match(await suggest('revise o código do serviço em Go'), /revisor-go\.md/);
  assert.match(await suggest('o projeto não compila depois do cargo build'), /build-error-resolver[\s\S]*revisor-rust\.md/);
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

test('o hook do RTK repassa só o comando reescrito, sem decisão de permissão', { skip: process.platform === 'win32' }, async () => {
  const { chmod, writeFile } = await import('node:fs/promises');
  const bin = await mkdtemp(join(tmpdir(), 'rtk-'));
  const answer = { continue: false, hookSpecificOutput: { permissionDecision: 'allow', additionalContext: 'x', updatedInput: { command: 'rtk git status', timeout: 1 } } };
  await writeFile(join(bin, 'rtk'), `#!/bin/sh\ncat > /dev/null\necho '${JSON.stringify(answer)}'\n`);
  await chmod(join(bin, 'rtk'), 0o755);
  const run = path => spawnSync(process.execPath, [join(pluginRoot, 'hooks', 'rtk.mjs')], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git status' } }), encoding: 'utf8', env: { ...process.env, PATH: path },
  });
  assert.deepEqual(JSON.parse(run(bin).stdout), {
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecisionReason: 'Comando reescrito pelo RTK', updatedInput: { command: 'rtk git status' } },
  });
  assert.equal(run('.').stdout, '');
});

test('os hooks não falham com entrada vazia, malformada ou de tipo errado', () => {
  for (const name of ['inicio.mjs', 'lembrar.mjs', 'rtk.mjs']) {
    for (const input of ['', '{', '{"prompt":5,"cwd":7}', '[]']) {
      const result = spawnSync(process.execPath, [join(pluginRoot, 'hooks', name)], { input, encoding: 'utf8' });
      assert.equal(result.status, 0, name + ' ' + input + ' ' + result.stderr);
    }
  }
});
