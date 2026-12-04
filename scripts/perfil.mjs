import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { parseJsonFile } from './catalogo.mjs';

const WINDOWS_EXTENSIONS = ['.exe', '.cmd', '.bat'];
const WINDOWS_EXECUTABLE = /\.(exe|com|cmd|bat)$/i;
const BATCH_FILE = /\.(cmd|bat)$/i;
const SAFE_BATCH_ARGUMENT = /^[\w@%+=:,./\\-]+$/;
const COMMAND_TIMEOUT_MS = 120_000;

function isInside(base, target) {
  const path = relative(base, target);
  return path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path);
}

export async function loadProfile(path, catalog) {
  const profile = await parseJsonFile(path);
  if (!Array.isArray(profile?.criterios) || !profile.criterios.length) {
    throw new Error('O perfil precisa declarar pelo menos um critério.');
  }
  if (profile.pasta !== undefined && (typeof profile.pasta !== 'string' || !profile.pasta.trim())) {
    throw new Error('Informe uma pasta de projeto válida.');
  }
  const profileDir = resolve(dirname(path));
  const cwd = resolve(profileDir, profile.pasta ?? '.');
  if (!isInside(profileDir, cwd)) {
    throw new Error('A pasta do projeto precisa ficar dentro da pasta do perfil (' + profileDir + '): ' + profile.pasta);
  }
  const ids = new Set();
  const executors = new Map(catalog.executors.map(agent => [agent.name, agent]));
  const critics = new Set(catalog.critics.map(agent => agent.name));
  for (const criterion of profile.criterios) {
    const { id, descricao, executor, critico, comando, evidencia } = criterion ?? {};
    if (typeof id !== 'string' || !id.trim() || ids.has(id) ||
        typeof descricao !== 'string' || !descricao.trim() || !executors.has(executor) || !critics.has(critico)) {
      throw new Error('Critério inválido ou repetido: ' + id);
    }
    ids.add(id);
    if (comando !== undefined && (!Array.isArray(comando) || !comando.length ||
        comando.some(part => typeof part !== 'string' || !part.trim()))) {
      throw new Error('Comando inválido no critério ' + id);
    }
    if (evidencia !== undefined && (comando !== undefined || !evidencia ||
        typeof evidencia.arquivo !== 'string' || !evidencia.arquivo.trim() ||
        !Array.isArray(evidencia.campo) || !evidencia.campo.length ||
        evidencia.campo.some(key => typeof key !== 'string' || !key) ||
        !Object.hasOwn(evidencia, 'igual'))) {
      throw new Error('Evidencia JSON invalida no criterio ' + id);
    }
    if (evidencia && !isInside(cwd, resolve(cwd, evidencia.arquivo))) {
      throw new Error('O arquivo de evidência do critério ' + id + ' precisa ficar dentro da pasta do projeto (' + cwd + '): ' + evidencia.arquivo);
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
    cwd,
    catalog: {
      ...catalog,
      executors: catalog.executors.filter(agent => selected.has(agent.name)),
      critics: catalog.critics.filter(agent => profile.criterios.some(item => item.critico === agent.name)),
      stages: catalog.stages.map(stage => stage.filter(name => selected.has(name))).filter(stage => stage.length),
    },
  };
}

export function findCommand(name, env = process.env, platform = process.platform) {
  if (platform !== 'win32' || /[\\/]/.test(name)) return name;
  const fileNames = WINDOWS_EXECUTABLE.test(name) ? [name] : WINDOWS_EXTENSIONS.map(extension => name + extension);
  for (const folder of (env.PATH ?? env.Path ?? '').split(delimiter)) {
    if (!isAbsolute(folder)) continue;
    for (const fileName of fileNames) {
      const candidate = join(folder, fileName);
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
}

const notRun = reason => ({
  estado: 'nao_executado', codigo: null, stdout: '', stderr: '', erro: 'comando não pôde ser executado: ' + reason,
});

function execute(command, args, cwd, platform) {
  const batch = platform === 'win32' && BATCH_FILE.test(command);
  const unsafe = batch ? args.filter(arg => !SAFE_BATCH_ARGUMENT.test(arg)) : [];
  if (unsafe.length) {
    return notRun('arquivos .cmd e .bat não aceitam argumentos com espaços ou caracteres especiais: ' + unsafe.join(' '));
  }
  const [file, finalArgs] = batch
    ? [process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', '"' + ['"' + command + '"', ...args].join(' ') + '"']]
    : [command, args];
  return new Promise(done => {
    try {
      execFile(file, finalArgs, {
        cwd, shell: false, windowsHide: true, timeout: COMMAND_TIMEOUT_MS, maxBuffer: 1024 * 1024, windowsVerbatimArguments: batch,
      }, (error, stdout, stderr) => {
        if (error?.syscall?.startsWith('spawn')) return done(notRun(error.message));
        done({
          estado: error ? 'falhou' : 'verificado',
          codigo: error ? (Number.isInteger(error.code) ? error.code : 1) : 0,
          stdout,
          stderr,
          erro: error?.killed && error.code === null
            ? 'o comando excedeu o tempo limite de ' + COMMAND_TIMEOUT_MS / 1000 + ' s' : error?.message,
        });
      });
    } catch (error) {
      done(notRun(error.message));
    }
  });
}

export async function collectEvidence({ criteria, cwd }, { env = process.env, platform = process.platform } = {}) {
  const results = [];
  const documents = new Map();
  for (const { id, comando, evidencia } of criteria) {
    if (evidencia) {
      const path = resolve(cwd, evidencia.arquivo);
      if (!documents.has(path)) documents.set(path, parseJsonFile(path));
      try {
        let value = await documents.get(path);
        for (const key of evidencia.campo) {
          value = value !== null && typeof value === 'object' && Object.hasOwn(value, key)
            ? value[key] : undefined;
        }
        const matches = isDeepStrictEqual(value, evidencia.igual);
        results.push({ criterio: id, estado: matches ? 'verificado' : 'falhou', codigo: matches ? 0 : 1,
          stdout: JSON.stringify({ arquivo: evidencia.arquivo, campo: evidencia.campo,
            esperado: evidencia.igual, observado: value, campo_ausente: value === undefined }), stderr: '' });
      } catch (error) {
        results.push({ criterio: id, estado: 'falhou', codigo: 1, stdout: '', stderr: error.message });
      }
      continue;
    }
    if (!comando) continue;
    const [name, ...args] = comando;
    const command = findCommand(name, env, platform);
    const result = command === null
      ? notRun('"' + name + '" não foi encontrado nas pastas absolutas do PATH')
      : await execute(command, args, cwd, platform);
    results.push({ criterio: id, ...result });
  }
  return results;
}
