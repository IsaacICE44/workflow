import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const memoryScript = join(dirname(fileURLToPath(import.meta.url)), 'memoria.py');
const PYTHON_COMMANDS = process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python'];

const same = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);

function ancestors(folder) {
  const list = [folder];
  while (dirname(list.at(-1)) !== list.at(-1)) list.push(dirname(list.at(-1)));
  const home = list.findIndex(item => same(item, homedir()));
  return home < 0 ? list : list.slice(0, home);
}

export function memoryRoot(cwd, env = process.env) {
  if (env.WORKFLOW_MEMORIA) return resolve(env.WORKFLOW_MEMORIA);
  const start = resolve(cwd);
  const folders = ancestors(start);
  const withMemory = folders.find(folder => existsSync(join(folder, '.workflow-memoria')));
  if (withMemory) return join(withMemory, '.workflow-memoria');
  const project = folders.find(folder => existsSync(join(folder, '.git'))) ?? start;
  const projectId = createHash('sha256').update(project.toLowerCase()).digest('hex').slice(0, 8);
  return join(homedir(), '.workflow-memoria', `${basename(project) || 'raiz'}-${projectId}`);
}

export function runMemory(root, args, input = '', timeout = 8000) {
  for (const python of PYTHON_COMMANDS) {
    const result = spawnSync(python, [memoryScript, '--root', root, ...args], {
      input, encoding: 'utf8', timeout, windowsHide: true,
      env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
    });
    if (result.error?.code === 'ENOENT') continue;
    return { ok: result.status === 0, output: (result.stdout ?? '').trim(), error: (result.stderr ?? '').trim() };
  }
  return { ok: false, output: '', error: 'Python 3.10 ou superior não foi encontrado.' };
}
