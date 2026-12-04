#!/usr/bin/env node
import {
  cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, rmSync, rmdirSync,
  symlinkSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const pluginRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const MAIN = 'workflow';
const MARKER = '.workflow-instalado';
const MAX_TEXT_BYTES = 1024 * 1024;
const CLIENTS = {
  OpenCode: ['.config', 'opencode'],
  Copilot: ['.copilot'],
  Gemini: ['.gemini'],
  Qwen: ['.qwen'],
  Cursor: ['.cursor'],
  Antigravity: ['.gemini', 'antigravity'],
  Windsurf: ['.windsurf'],
  Continue: ['.continue'],
  Kiro: ['.kiro'],
  Trae: ['.trae'],
  Roo: ['.roo'],
  Goose: ['.config', 'goose'],
  Factory: ['.factory'],
  Augment: ['.augment'],
};

export const targetName = skill => (skill === MAIN ? MAIN : `${MAIN}-${skill}`);

function notice(root) {
  return [
    `Pasta do plugin: \`${root}\`. Os caminhos \`scripts/\`, \`agents/\`, \`hooks/\`, \`docs/\` e \`library/\` citados abaixo ficam nela.`,
    'Neste cliente, as skills do Workflow se chamam `workflow-<nome>` e não há subagentes `workflow:*`: leia o arquivo do agente ou do perfil e siga-o.',
    `Também não há rota nem memória automáticas. No início de uma tarefa, execute \`node "${root}/hooks/lembrar.mjs" "<pedido resumido>"\` a partir da pasta do projeto e use as rotas e notas impressas.`,
  ].join(' ');
}

function rewrite(text, skill, skills, root) {
  let result = text.replaceAll(`${MAIN}:${MAIN}`, MAIN);
  for (const other of skills.filter(name => name !== MAIN)) {
    result = result.replaceAll(`${MAIN}:${other}`, targetName(other)).replaceAll(`../../${other}/`, `../../${targetName(other)}/`);
  }
  if (skill === MAIN) {
    result = result
      .replaceAll('../../../library/', `${root}/library/`)
      .replaceAll('../../library/', `${root}/library/`)
      .replaceAll('../../../docs/', `${root}/docs/`)
      .replaceAll('../../docs/', `${root}/docs/`)
      .replaceAll('../../../README.md', `${root}/README.md`);
  }
  return result;
}

function rewriteFolder(folder, skill, skills, root) {
  for (const entry of readdirSync(folder, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath ?? entry.path, entry.name);
    const bytes = readFileSync(path);
    if (bytes.length > MAX_TEXT_BYTES || bytes.includes(0)) continue;
    const text = bytes.toString('utf8');
    let updated = rewrite(text, skill, skills, root);
    if (path === join(folder, 'SKILL.md')) {
      updated = updated.replace(/^name: .*$/m, `name: ${targetName(skill)}`);
      if (skill === MAIN) updated = updated.replace(/^# Workflow$/m, `# Workflow\n\n${notice(root)}`);
    }
    if (updated !== text) writeFileSync(path, updated);
  }
}

const normalize = path => resolve(path.replace(/^\\\\\?\\/, '')).toLowerCase();

function linkedTo(path, store) {
  try {
    return lstatSync(path).isSymbolicLink() && normalize(readlinkSync(path)).startsWith(normalize(store) + sep);
  } catch {
    return false;
  }
}

function present(path) {
  try { return Boolean(lstatSync(path)); } catch { return false; }
}

function staleLinks(folder, store) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder).filter(name => name.startsWith(MAIN)).map(name => join(folder, name)).filter(path => linkedTo(path, store));
}

function unlink(path) {
  try { unlinkSync(path); } catch { rmdirSync(path); }
}

export function install({ home = homedir(), root = pluginRoot, remove = false } = {}) {
  const pluginPath = resolve(root).replace(/\\/g, '/');
  const store = join(home, '.workflow', 'skills');
  const skills = readdirSync(join(root, 'skills'), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && existsSync(join(root, 'skills', entry.name, 'SKILL.md')))
    .map(entry => entry.name);
  const report = [];

  if (existsSync(store) && !existsSync(join(store, MARKER))) {
    throw new Error(`${store} existe e não foi criada por este instalador. Nada foi alterado.`);
  }
  rmSync(store, { recursive: true, force: true });
  if (!remove) {
    mkdirSync(store, { recursive: true });
    writeFileSync(join(store, MARKER), pluginPath + '\n');
    for (const skill of skills) {
      const destination = join(store, targetName(skill));
      cpSync(join(root, 'skills', skill), destination, { recursive: true });
      rewriteFolder(destination, skill, skills, pluginPath);
    }
  }

  for (const [client, parts] of Object.entries(CLIENTS)) {
    const base = join(home, ...parts);
    if (!existsSync(base)) continue;
    const folder = join(base, 'skills');
    let linked = 0;
    const skipped = [];
    for (const link of staleLinks(folder, store)) unlink(link);
    for (const skill of skills) {
      const link = join(folder, targetName(skill));
      if (remove) continue;
      if (present(link)) {
        skipped.push(targetName(skill));
        continue;
      }
      mkdirSync(folder, { recursive: true });
      symlinkSync(join(store, targetName(skill)), link, 'junction');
      linked += 1;
    }
    report.push(remove ? `${client}: skills do Workflow removidas de ${folder}`
      : `${client}: ${linked} skills em ${folder}` + (skipped.length ? ` (já existiam e foram mantidas: ${skipped.join(', ')})` : ''));
  }
  if (!report.length) report.push('Nenhuma outra IA foi encontrada nesta máquina.');
  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    console.log(install({ remove: process.argv.includes('--remover') }).join('\n'));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
