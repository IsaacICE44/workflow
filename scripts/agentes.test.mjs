import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

async function names(folder) {
  const files = (await readdir(join(root, folder))).filter(file => file.endsWith('.md') && file !== 'CATALOGO.md');
  const found = [];
  for (const file of files) {
    const text = await readFile(join(root, folder, file), 'utf8');
    const name = /^name: (.+)$/m.exec(text)?.[1];
    assert.equal(name, file.slice(0, -3), folder + '/' + file);
    assert.match(text, /^description: .{20,}$/m, folder + '/' + file);
    found.push(name);
  }
  return found;
}

test('os agentes carregados e os perfis sob demanda somam 142, sem nomes repetidos', async () => {
  const loaded = await names('agents');
  const onDemand = await names(join('library', 'agentes'));
  assert.equal(loaded.length, 33);
  assert.equal(onDemand.length, 109);
  assert.equal(new Set([...loaded, ...onDemand]).size, 142);
});

test('o catálogo lista cada perfil sob demanda uma vez', async () => {
  const catalog = await readFile(join(root, 'library', 'agentes', 'CATALOGO.md'), 'utf8');
  const listed = [...catalog.matchAll(/\]\(([a-z0-9-]+)\.md\)/g)].map(match => match[1]).sort();
  assert.deepEqual(listed, (await names(join('library', 'agentes'))).sort());
});
