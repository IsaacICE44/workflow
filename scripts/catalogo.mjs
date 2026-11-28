import { readFile, readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const pluginRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CRITIC_HINT = /(reviewer|evaluator|analyzer|auditor|sanitizer|critic|critico)/;

export function claudeDir() {
  return process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
}

async function readJsonIfExists(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new Error('Não foi possível ler ' + path + ': ' + error.message);
  }
}

/**
 * Lê os agentes dos plugins instalados e ativos no Claude Code, direto da
 * instalação do usuário. Nada é copiado para o Workflow.
 * Os nomes seguem o formato do Claude Code: plugin:agente.
 */
export async function discoverInstalled({ dir = claudeDir(), exclude = ['workflow'] } = {}) {
  const installed = await readJsonIfExists(join(dir, 'plugins', 'installed_plugins.json'));
  const settings = await readJsonIfExists(join(dir, 'settings.json'));
  const enabled = settings?.enabledPlugins ?? {};
  const found = [];
  for (const [key, entries] of Object.entries(installed?.plugins ?? {})) {
    const plugin = key.split('@')[0];
    if (exclude.includes(plugin) || enabled[key] === false) continue;
    const entry = [entries].flat().at(-1);
    if (!entry?.installPath) continue;
    let files;
    try {
      files = (await readdir(join(entry.installPath, 'agents'))).filter(file => file.endsWith('.md')).sort();
    } catch {
      continue;
    }
    for (const file of files) {
      try {
        const agent = await readAgentFile(join(entry.installPath, 'agents', file));
        found.push({
          ...agent,
          name: plugin + ':' + agent.name,
          role: CRITIC_HINT.test(agent.name) ? 'critico' : 'executor',
          specialty: agent.description,
          pair: null,
          source: 'instalado:' + key + '@' + (entry.version ?? '?'),
        });
      } catch {
        // Definições ilegíveis de outros plugins são ignoradas na descoberta.
      }
    }
  }
  // O mesmo plugin instalado por dois marketplaces gera nomes iguais: fica a última instalação lida.
  return [...new Map(found.map(agent => [agent.name, agent])).values()];
}

function matches(name, patterns) {
  return patterns.some(pattern => pattern === '*' || pattern === name
    || (pattern.endsWith(':*') && name.startsWith(pattern.slice(0, -1))));
}
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

export function parseAgent(text, origin) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!match) throw new Error('Definição sem frontmatter: ' + origin);
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (pair) meta[pair[1]] = pair[2].trim();
  }
  const instructions = match[2].trim();
  if (!meta.name || !NAME.test(meta.name)) throw new Error('Nome ausente ou inválido em ' + origin);
  if (!instructions) throw new Error('Definição sem instruções: ' + origin);
  const tools = meta.tools ? meta.tools.split(',').map(tool => tool.trim()).filter(Boolean) : [];
  return { name: meta.name, description: meta.description ?? '', tools, instructions };
}

export function assertLocalUrl(url, label) {
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error('URL inválida para o modelo ' + label + ': ' + url); }
  if (!['http:', 'https:'].includes(parsed.protocol) || !LOOPBACK.has(parsed.hostname)) {
    throw new Error('O modelo ' + label + ' precisa apontar para este computador (127.0.0.1, localhost ou ::1): ' + url);
  }
  return parsed.origin;
}

async function readAgentFile(path) {
  return parseAgent(await readFile(path, 'utf8'), path);
}

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    throw new Error('Não foi possível ler ' + path + ': ' + error.message);
  }
}

/**
 * Monta a equipe a partir das definições do plugin (agents/*.md),
 * do manifesto config/equipe.json e, opcionalmente, de uma configuração local
 * com modelos, atribuições e agentes extras.
 */
export async function loadCatalog({ root = pluginRoot, configPath, include = [], installedDir } = {}) {
  const team = await readJson(join(root, 'config', 'equipe.json'));
  const config = configPath ? await readJson(configPath) : {};
  const configDir = configPath ? dirname(resolve(configPath)) : root;

  const models = {};
  for (const key of new Set([...Object.keys(team.modelos), ...Object.keys(config.modelos ?? {})])) {
    const normalize = value => (typeof value === 'string' ? { url: value } : value ?? {});
    const value = { ...normalize(team.modelos[key]), ...normalize(config.modelos?.[key]) };
    const contexto = value.contexto ?? 2048;
    if (!Number.isSafeInteger(contexto) || contexto < 512) throw new Error('Contexto inválido para o modelo ' + key);
    if (value.comando !== undefined && (!Array.isArray(value.comando) || !value.comando.length
      || !value.comando.every(part => typeof part === 'string'))) {
      throw new Error('comando do modelo ' + key + ' deve ser uma lista, por exemplo ["llama-server", "-m", "{arquivo}"]');
    }
    const url = assertLocalUrl(value.url, key);
    const tokensPerImage = value.tokens_por_imagem ?? 768;
    if (!Number.isSafeInteger(tokensPerImage) || tokensPerImage < 1) throw new Error('tokens_por_imagem inválido para o modelo ' + key);
    if (value.comando) {
      if (!new URL(value.url).port) throw new Error('O modelo ' + key + ' tem comando: informe a porta na url, por exemplo http://127.0.0.1:8080');
      if (!value.comando.some(part => part.includes('{contexto}'))) {
        throw new Error('O comando do modelo ' + key + ' precisa usar {contexto} (por exemplo "-c", "{contexto}") para o servidor e o Workflow usarem o mesmo contexto');
      }
    }
    models[key] = {
      url,
      descricao: value.descricao ?? '',
      contexto,
      imagens: value.imagens === true,
      tokens_por_imagem: tokensPerImage,
      // Modelos com raciocínio (Qwen3, Qwen3.5) gastam o limite de saída pensando; desligado por padrão.
      pensar: value.pensar === true,
      comando: value.comando,
      arquivo: value.arquivo ? resolve(configDir, value.arquivo) : undefined,
    };
  }

  const agents = new Map();
  const add = (agent) => {
    if (agents.has(agent.name)) throw new Error('Agente duplicado no catálogo: ' + agent.name);
    agents.set(agent.name, agent);
  };

  for (const pair of team.pares) {
    const executor = await readAgentFile(join(root, 'agents', pair.executor + '.md'));
    const critic = await readAgentFile(join(root, 'agents', pair.critico + '.md'));
    add({
      ...executor, role: 'executor', specialty: pair.especialidade, model: pair.modelo, pair: critic.name,
      depends: pair.depende ?? [], always: pair.sempre === true, source: 'plugin',
    });
    add({
      ...critic, role: 'critico', specialty: critic.description, pair: executor.name, source: 'plugin',
      model: team.modelo_por_critico?.[critic.name] ?? team.modelo_dos_criticos,
    });
  }

  for (const [index, extra] of (config.extras ?? []).entries()) {
    const label = 'extras[' + index + ']';
    if (!['executor', 'critico'].includes(extra.papel)) throw new Error(label + ': papel deve ser executor ou critico');
    let definition;
    if (extra.arquivo) {
      definition = await readAgentFile(resolve(configDir, extra.arquivo));
    } else {
      if (typeof extra.instrucoes !== 'string' || !extra.instrucoes.trim()) {
        throw new Error(label + ': informe instrucoes ou arquivo');
      }
      definition = { name: extra.nome, description: extra.especialidade ?? '', tools: [], instructions: extra.instrucoes.trim() };
    }
    const name = extra.nome ?? definition.name;
    if (!NAME.test(name ?? '')) throw new Error(label + ': nome inválido');
    if (typeof extra.especialidade !== 'string' || !extra.especialidade.trim()) throw new Error(label + ': informe a especialidade');
    if (!Array.isArray(extra.ferramentas ?? []) || !(extra.ferramentas ?? []).every(tool => typeof tool === 'string')) {
      throw new Error(label + ': ferramentas deve ser uma lista de nomes');
    }
    add({
      ...definition, name, role: extra.papel, specialty: extra.especialidade.trim(),
      model: extra.modelo, tools: extra.ferramentas ?? definition.tools, pair: extra.par ?? null,
      depends: extra.depende ?? [], source: 'configuracao',
    });
  }

  const patterns = [...(config.incluir ?? []), ...include];
  if (patterns.length) {
    const installed = await discoverInstalled({ dir: installedDir });
    const selected = installed.filter(agent => matches(agent.name, patterns) && !agents.has(agent.name));
    const unmatched = patterns.filter(pattern => !installed.some(agent => matches(agent.name, [pattern])));
    if (unmatched.length) throw new Error('Nenhum agente instalado corresponde a: ' + unmatched.join(', '));
    for (const agent of selected) {
      const role = config.papeis?.[agent.name] ?? agent.role;
      if (!['executor', 'critico'].includes(role)) throw new Error('Papel inválido para ' + agent.name + ': ' + role);
      add({ ...agent, role, depends: [], model: config.modelo_dos_instalados ?? team.modelo_dos_instalados ?? 'raciocinio' });
    }
  }

  for (const [name, model] of Object.entries(config.atribuicoes ?? {})) {
    if (!agents.has(name)) throw new Error('Atribuição para agente inexistente: ' + name);
    agents.get(name).model = model;
  }

  for (const agent of agents.values()) {
    if (!models[agent.model]) throw new Error('Modelo "' + agent.model + '" não configurado para ' + agent.name);
    if (agent.pair) {
      const other = agents.get(agent.pair);
      if (!other || other.role === agent.role) throw new Error('Par inválido para ' + agent.name + ': ' + agent.pair);
    }
  }

  for (const agent of agents.values()) {
    for (const dependency of agent.depends ?? []) {
      if (agents.get(dependency)?.role !== 'executor' || agent.role !== 'executor') {
        throw new Error('Dependência inválida: ' + agent.name + ' → ' + dependency);
      }
    }
  }
  const stages = executorStages([...agents.values()].filter(agent => agent.role === 'executor'));

  const list = [...agents.values()];
  return {
    stages,
    models,
    executors: list.filter(agent => agent.role === 'executor'),
    critics: list.filter(agent => agent.role === 'critico'),
  };
}

/** Agrupa executores em etapas: cada etapa só depende de etapas anteriores. */
export function executorStages(executors) {
  const pending = new Map(executors.map(agent => [agent.name, agent]));
  const done = new Set();
  const stages = [];
  while (pending.size) {
    const stage = [...pending.values()].filter(agent => agent.depends.every(dependency => done.has(dependency)));
    if (!stage.length) throw new Error('Dependências circulares entre: ' + [...pending.keys()].join(', '));
    for (const agent of stage) pending.delete(agent.name);
    for (const agent of stage) done.add(agent.name);
    stages.push(stage.map(agent => agent.name));
  }
  return stages;
}

export function formatCatalog({ models, executors, critics, stages }) {
  const lines = [`Equipe: ${executors.length} executores, ${critics.length} críticos`, '', 'Modelos:'];
  for (const [key, model] of Object.entries(models)) {
    const engine = model.comando ? 'iniciado pelo Workflow' : 'servidor externo';
    lines.push(`  ${key.padEnd(12)} ${model.url}  contexto=${model.contexto}${model.imagens ? ' imagens' : ''}  ${engine}`);
  }
  lines.push('', 'Etapas dos executores:');
  stages.forEach((stage, index) => lines.push(`  ${index + 1}. ${stage.join(', ')}`));
  for (const [title, group] of [['Executores', executors], ['Críticos', critics]]) {
    lines.push('', title + ':');
    for (const agent of group) {
      const extra = agent.source === 'configuracao' ? ' [extra]'
        : agent.source.startsWith('instalado:') ? ' [instalado]' : '';
      lines.push(`  ${agent.name.padEnd(26)} modelo=${agent.model.padEnd(11)} par=${(agent.pair ?? '-').padEnd(26)}${extra}`);
    }
  }
  return lines.join('\n');
}
