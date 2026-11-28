import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export async function loadProfile(path, catalog) {
  const profile = JSON.parse(await readFile(path, 'utf8'));
  if (!Array.isArray(profile?.criterios) || !profile.criterios.length) {
    throw new Error('O perfil precisa declarar pelo menos um critério.');
  }
  if (profile.pasta !== undefined && (typeof profile.pasta !== 'string' || !profile.pasta.trim())) {
    throw new Error('Informe uma pasta de projeto válida.');
  }
  const ids = new Set();
  const executors = new Map(catalog.executors.map(agent => [agent.name, agent]));
  const critics = new Set(catalog.critics.map(agent => agent.name));
  for (const criterion of profile.criterios) {
    const { id, descricao, executor, critico, comando } = criterion ?? {};
    if (typeof id !== 'string' || !id.trim() || ids.has(id) ||
        typeof descricao !== 'string' || !descricao.trim() || !executors.has(executor) || !critics.has(critico)) {
      throw new Error('Critério inválido ou repetido: ' + id);
    }
    ids.add(id);
    if (comando !== undefined && (!Array.isArray(comando) || !comando.length ||
        comando.some(part => typeof part !== 'string' || !part.trim()))) {
      throw new Error('Comando inválido no critério ' + id);
    }
  }

  const selected = new Set();
  function select(name) {
    if (selected.has(name)) return;
    selected.add(name);
    for (const dependency of executors.get(name).depends) select(dependency);
  }
  for (const criterion of profile.criterios) select(criterion.executor);
  return {
    criteria: profile.criterios,
    cwd: resolve(dirname(path), profile.pasta ?? '.'),
    catalog: {
      ...catalog,
      executors: catalog.executors.filter(agent => selected.has(agent.name)),
      critics: catalog.critics.filter(agent => profile.criterios.some(item => item.critico === agent.name)),
      stages: catalog.stages.map(stage => stage.filter(name => selected.has(name))).filter(stage => stage.length),
    },
  };
}

export async function collectEvidence({ criteria, cwd }) {
  const results = [];
  for (const { id, comando } of criteria) {
    if (!comando) continue;
    const [file, ...args] = comando;
    const result = await new Promise(resolveResult => {
      execFile(file, args, { cwd, shell: false, windowsHide: true, timeout: 120_000, maxBuffer: 1024 * 1024 },
        (error, stdout, stderr) => resolveResult({
          estado: error ? 'falhou' : 'verificado',
          codigo: error?.code ?? 0,
          stdout,
          stderr,
          erro: error?.message,
        }));
    });
    results.push({ criterio: id, ...result });
  }
  return results;
}
