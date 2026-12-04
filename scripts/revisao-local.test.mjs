import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { promisify } from 'node:util';
import { discoverInstalled, loadCatalog, pluginRoot } from './catalogo.mjs';
import { EngineError, EngineManager } from './motor.mjs';
import { collectEvidence, findCommand, loadProfile } from './perfil.mjs';

const run = promisify(execFile);
const script = join(pluginRoot, 'scripts', 'revisao-local.mjs');

async function tempDir() {
  return mkdtemp(join(tmpdir(), 'workflow-revisao-'));
}

test('o catálogo padrão tem 12 executores e 12 críticos pareados, todos definidos no plugin', async () => {
  const { executors, critics } = await loadCatalog();
  assert.equal(executors.length, 12);
  assert.equal(critics.length, 12);
  for (const executor of executors) {
    const critic = critics.find(agent => agent.name === executor.pair);
    assert.ok(critic, 'sem crítico para ' + executor.name);
    assert.equal(critic.pair, executor.name);
    assert.equal(executor.source, 'plugin');
    assert.ok(executor.instructions.length > 100, 'instruções vazias em ' + executor.name);
    assert.ok(critic.instructions.includes(executor.name), critic.name + ' não cita seu par');
  }
});

test('um agente extra entra pela configuração sem editar o script', async () => {
  const dir = await tempDir();
  await writeFile(join(dir, 'critico-seguranca.md'),
    '---\nname: critico-seguranca\ndescription: Segurança.\ntools: Read, Grep\n---\n\nVerifique segredos e entradas não validadas.\n');
  const config = join(dir, 'local.json');
  await writeFile(config, JSON.stringify({
    modelos: { seguranca: 'http://localhost:9000' },
    extras: [
      { papel: 'critico', arquivo: 'critico-seguranca.md', especialidade: 'segurança', modelo: 'seguranca', ferramentas: ['Read'] },
      { nome: 'documentador', papel: 'executor', especialidade: 'documentação', modelo: 'raciocinio', instrucoes: 'Documente a entrega.' },
    ],
    atribuicoes: { planner: 'codigo' },
  }));
  const { stdout } = await run(process.execPath, [script, '--listar', '--json', '--config', config]);
  const listed = JSON.parse(stdout);
  assert.equal(listed.executors.length, 13);
  assert.equal(listed.critics.length, 13);
  const extra = listed.critics.find(agent => agent.name === 'critico-seguranca');
  assert.deepEqual([extra.source, extra.model, extra.tools], ['configuracao', 'seguranca', ['Read']]);
  assert.equal(listed.executors.find(agent => agent.name === 'planner').model, 'codigo');
});

test('agentes de plugins instalados entram com --incluir, lidos da instalação sem cópia', async () => {
  const dir = await tempDir();
  const plugin = join(dir, 'cache', 'outro', '1.0.0');
  await mkdir(join(plugin, 'agents'), { recursive: true });
  await writeFile(join(plugin, 'agents', 'go-reviewer.md'),
    '---\nname: go-reviewer\ndescription: Revisa Go.\ntools: Read\n---\n\nRevise código Go.\n');
  await writeFile(join(plugin, 'agents', 'docs-writer.md'),
    '---\nname: docs-writer\ndescription: Escreve docs.\n---\n\nEscreva documentação.\n');
  await mkdir(join(dir, 'plugins'));
  await writeFile(join(dir, 'plugins', 'installed_plugins.json'), JSON.stringify({
    version: 2,
    plugins: {
      'outro@loja': [{ installPath: plugin, version: '1.0.0' }],
      'desligado@loja': [{ installPath: plugin, version: '1.0.0' }],
    },
  }));
  await writeFile(join(dir, 'settings.json'), JSON.stringify({ enabledPlugins: { 'desligado@loja': false } }));

  const installed = await discoverInstalled({ dir });
  assert.deepEqual(installed.map(agent => [agent.name, agent.role]),
    [['outro:docs-writer', 'executor'], ['outro:go-reviewer', 'critico']]);

  const all = await loadCatalog({ include: ['outro:*'], installedDir: dir });
  assert.equal(all.executors.length, 13);
  assert.equal(all.critics.length, 13);
  assert.match(all.critics.at(-1).source, /^instalado:outro@loja@1\.0\.0$/);

  await assert.rejects(loadCatalog({ include: ['outro:inexistente'], installedDir: dir }), /Nenhum agente instalado/);
});

test('endpoints fora deste computador são recusados', async () => {
  const dir = await tempDir();
  const config = join(dir, 'remoto.json');
  await writeFile(config, JSON.stringify({ modelos: { raciocinio: 'https://api.example.com' } }));
  await assert.rejects(loadCatalog({ configPath: config }), /precisa apontar para este computador/);
});

test('rodada completa: 144 pareceres, correção do executor reprovado e aprovação', async () => {
  const calls = [];
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const { messages, response_format } = JSON.parse(body);
    const input = JSON.parse(messages[1].content);
    let content;
    if (response_format) {
      const keys = /exatamente estas chaves: ([^\n]+)\./.exec(messages[0].content)[1].split(', ');
      calls.push('critico:' + input.pair);
      content = JSON.stringify(Object.fromEntries(keys.map(key => {
        const wrong = input.drafts[key].includes('ERRO');
        return [key, {
          status: wrong ? 'revise' : 'approve',
          criterio: 'escala',
          evidence: wrong ? 'A entrega declara escala 0.01.' : 'Entrega consistente.',
          suggestion: wrong ? 'Use escala 1.0.' : '',
        }];
      })));
    } else {
      calls.push('executor:' + input.name);
      content = input.feedback.length ? 'corrigido: escala 1.0'
        : input.name === 'implementador-3d' ? 'ERRO: escala 0.01' : 'ok: ' + input.name;
    }
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }] }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = 'http://127.0.0.1:' + server.address().port;
    const dir = await tempDir();
    const config = join(dir, 'local.json');
    const brief = join(dir, 'pedido.txt');
    const output = join(dir, 'relatorio.json');
    const model = { url, contexto: 32768 };
    await writeFile(config, JSON.stringify({ modelos: { raciocinio: model, codigo: model, visao: model } }));
    await writeFile(brief, 'Exportar um cubo de 1 m como FBX e importar no Unreal com 100 cm.');
    const { stdout } = await run(process.execPath, [script, brief, output, '3', '--config', config]);
    assert.match(stdout, /aprovado pelos críticos/);

    const report = JSON.parse(await readFile(output, 'utf8'));
    assert.equal(report.rounds.length, 2);
    const [first, second] = report.rounds;
    assert.equal(first.pareceres, 144);
    assert.equal(Object.keys(first.reviews).length, 12);
    assert.equal(first.reviews['critico-implementacao-3d']['implementador-3d'].status, 'revise');
    // A correção do implementador reabre quem depende dele: revisor visual e revisor de entrega.
    assert.deepEqual(second.revised, ['implementador-3d', 'revisor-visual-3d', 'delivery-reviewer']);
    assert.deepEqual(second.reabertos.map(item => item.agente), ['revisor-visual-3d', 'delivery-reviewer']);
    assert.ok(second.resolvidos.includes('critico-implementacao-3d→implementador-3d'));
    assert.deepEqual(second.abertos, []);
    assert.notEqual(first.versao, second.versao);
    assert.equal(second.pareceres, 144);
    assert.equal(calls.length, 24 + 3 + 12);
    // O implementador recebeu a entrega do planejador 3D, de que depende.
    assert.equal(first.drafts['planejador-3d'], 'ok: planejador-3d');
  } finally {
    server.close();
  }
});

const fixture = join(pluginRoot, 'scripts', 'fixtures', 'llama-falso.mjs');

async function approvingServer() {
  const server = createServer(async (request, response) => {
    if (request.url === '/health') return response.end('{"status":"ok"}');
    let body = '';
    for await (const chunk of request) body += chunk;
    const { messages, response_format } = JSON.parse(body);
    const input = JSON.parse(messages[1].content);
    const content = response_format
      ? JSON.stringify(Object.fromEntries(/exatamente estas chaves: ([^\n]+)\./.exec(messages[0].content)[1].split(', ')
        .map(key => [key, { status: 'approve', criterio: 'geral', evidence: 'ok', suggestion: '' }])))
      : 'ok: ' + input.name + ' ' + 'evidência '.repeat(140);
    response.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }] }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return server;
}

async function freePort() {
  const probe = createServer();
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address();
  await new Promise(resolve => probe.close(resolve));
  return port;
}

async function portAnswers(url) {
  try {
    await fetch(url + '/health', { signal: AbortSignal.timeout(1_000) });
    return true;
  } catch {
    return false;
  }
}

test('um modelo por vez: o Workflow inicia e encerra cada motor e envia a imagem só ao modelo visual', async () => {
  const dir = await tempDir();
  const log = join(dir, 'motores.log');
  const ports = [await freePort(), await freePort(), await freePort()];
  const model = (key, offset, extra = {}) => ({
    url: 'http://127.0.0.1:' + ports[offset], contexto: 32768, ...extra,
    comando: [process.execPath, fixture, '--port', '{porta}', '--nome', key, '--log', log, '--contexto', '{contexto}'],
  });
  const config = join(dir, 'local.json');
  await writeFile(config, JSON.stringify({
    modelos: { raciocinio: model('raciocinio', 0), codigo: model('codigo', 1), visao: model('visao', 2, { imagens: true }) },
  }));
  const brief = join(dir, 'pedido.txt');
  const image = join(dir, 'render.png');
  await writeFile(brief, 'Revisar o render do cubo.');
  await writeFile(image, Buffer.from('89504e470d0a1a0a', 'hex'));
  const output = join(dir, 'relatorio.json');
  const { stdout } = await run(process.execPath, [script, brief, output, '1', '--config', config, '--imagem', image]);
  assert.match(stdout, /aprovado pelos críticos/);

  const report = JSON.parse(await readFile(output, 'utf8'));
  const events = report.motor.filter(event => event.evento !== 'pronto');
  // Nunca há dois motores ligados: cada início vem depois do encerramento do anterior.
  let loaded = null;
  for (const event of events) {
    if (event.evento === 'iniciar') { assert.equal(loaded, null, 'dois modelos carregados'); loaded = event.modelo; }
    else { assert.equal(event.modelo, loaded); loaded = null; }
  }
  assert.equal(loaded, null, 'motor ficou ligado no fim');
  const starts = events.filter(event => event.evento === 'iniciar').length;
  assert.ok(starts <= 10, 'trocas de modelo demais: ' + starts);

  const calls = (await readFile(log, 'utf8')).trim().split('\n').map(line => JSON.parse(line))
    .filter(entry => entry.event.startsWith('call:'));
  assert.equal(calls.length, 24);
  for (const call of calls) assert.equal(call.event.endsWith(':img1'), call.name === 'visao', call.event);
  // Os processos foram realmente encerrados: nenhuma porta continua respondendo.
  for (const port of ports) assert.equal(await portAnswers('http://127.0.0.1:' + port), false, 'porta ' + port + ' ainda responde');
});

test('porta já ocupada por outro servidor é recusada em vez de usar o modelo errado', async () => {
  const intruder = await approvingServer();
  try {
    const dir = await tempDir();
    const config = join(dir, 'local.json');
    await writeFile(config, JSON.stringify({ modelos: { raciocinio: {
      url: 'http://127.0.0.1:' + intruder.address().port, contexto: 32768,
      comando: [process.execPath, fixture, '--port', '{porta}', '--nome', 'r', '--log', join(dir, 'm.log'), '--contexto', '{contexto}'],
    } } }));
    const brief = join(dir, 'pedido.txt');
    await writeFile(brief, 'Teste.');
    await assert.rejects(run(process.execPath, [script, brief, join(dir, 'r.json'), '1', '--config', config]),
      error => /já está em uso/.test(error.stderr));
  } finally {
    intruder.close();
  }
});

test('JSON inválido de um crítico divide o lote e vira pendência em vez de interromper a rodada', async () => {
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const { messages, response_format } = JSON.parse(body);
    const input = JSON.parse(messages[1].content);
    let content;
    if (response_format) {
      const keys = /exatamente estas chaves: ([^\n]+)\./.exec(messages[0].content)[1].split(', ');
      // Sempre que o lote contém o planner, o modelo devolve um parecer sem evidência.
      content = JSON.stringify(Object.fromEntries(keys.map(key => [key, keys.includes('planner')
        ? { status: 'approve' } : { status: 'approve', criterio: 'geral', evidence: 'ok', suggestion: '' }])));
    } else {
      content = 'ok: ' + input.name;
    }
    response.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }] }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const url = 'http://127.0.0.1:' + server.address().port;
    const model = { url, contexto: 32768 };
    const dir = await tempDir();
    const config = join(dir, 'local.json');
    await writeFile(config, JSON.stringify({ modelos: { raciocinio: model, codigo: model, visao: model } }));
    const brief = join(dir, 'pedido.txt');
    await writeFile(brief, 'Teste.');
    const output = join(dir, 'relatorio.json');
    await assert.rejects(run(process.execPath, [script, brief, output, '1', '--config', config]), error => error.code === 2);
    const report = JSON.parse(await readFile(output, 'utf8'));
    const [first] = report.rounds;
    assert.equal(first.pareceres, 144);
    assert.ok(first.lotes_divididos >= 12, 'cada crítico deveria dividir o lote: ' + first.lotes_divididos);
    for (const critic of Object.keys(first.reviews)) {
      assert.equal(first.reviews[critic].planner.origem, 'orquestrador');
      assert.equal(first.reviews[critic].architect.status, 'approve');
    }
    assert.equal(report.status, 'impasse: recursos locais insuficientes');
  } finally {
    server.close();
  }
});

test('contexto de 2.048 tokens: divide revisões em lotes e registra o que não coube', async () => {
  const server = await approvingServer();
  try {
    const url = 'http://127.0.0.1:' + server.address().port;
    const dir = await tempDir();
    const config = join(dir, 'local.json');
    await writeFile(config, JSON.stringify({
      modelos: { raciocinio: url, codigo: url, visao: url },
      extras: [{ nome: 'executor-extenso', papel: 'executor', especialidade: 'teste', modelo: 'raciocinio', instrucoes: 'Regra detalhada. '.repeat(400) }],
    }));
    const brief = join(dir, 'pedido.txt');
    await writeFile(brief, 'Exportar um cubo de 1 m como FBX.');
    const output = join(dir, 'relatorio.json');
    await assert.rejects(run(process.execPath, [script, brief, output, '2', '--config', config]), error => error.code === 2);
    const report = JSON.parse(await readFile(output, 'utf8'));
    assert.equal(report.status, 'impasse: recursos locais insuficientes');
    const [first] = report.rounds;
    // Os 24 agentes próprios cabem em 2.048 tokens; só o extra extenso fica pendente.
    assert.deepEqual(first.pendentes.map(item => item.agente), ['executor-extenso']);
    assert.equal(first.pareceres, 12 * 13);
    assert.ok(first.lotes > 12, 'esperava mais de um lote por crítico, veio ' + first.lotes);
    const item = first.reviews['critico-revisao-codigo']['executor-extenso'];
    assert.deepEqual([item.status, item.origem], ['blocked', 'orquestrador']);
    assert.equal(first.reviews['critico-revisao-codigo']['code-reviewer'].status, 'approve');
  } finally {
    server.close();
  }
});

test('arquivo de pesos ilegível é apontado antes de iniciar o motor', async () => {
  const dir = await tempDir();
  const config = join(dir, 'local.json');
  await writeFile(config, JSON.stringify({ modelos: { raciocinio: {
    url: 'http://127.0.0.1:43999', arquivo: join(dir, 'nao-existe.gguf'), comando: ['llama-server', '-m', '{arquivo}', '-c', '{contexto}'],
  } } }));
  const brief = join(dir, 'pedido.txt');
  await writeFile(brief, 'Teste.');
  await assert.rejects(run(process.execPath, [script, brief, join(dir, 'r.json'), '1', '--config', config]),
    error => /não pode ser lido/.test(error.stderr));
});

test('respostas reais de modelos locais: JSON em cercas ```json e saída cortada no limite', async () => {
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const { messages, response_format } = JSON.parse(body);
    const input = JSON.parse(messages[1].content);
    let choice;
    if (response_format) {
      const keys = /exatamente estas chaves: ([^\n]+)\./.exec(messages[0].content)[1].split(', ');
      const json = JSON.stringify(Object.fromEntries(keys.map(key => [key, { status: 'approve', criterio: 'geral', evidence: 'ok', suggestion: '' }])));
      choice = { finish_reason: 'stop', message: { content: 'Segue o parecer:\n```json\n' + json + '\n```' } };
    } else {
      choice = { finish_reason: input.name === 'planner' ? 'length' : 'stop', message: { content: 'entrega de ' + input.name } };
    }
    response.end(JSON.stringify({ choices: [choice] }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const model = { url: 'http://127.0.0.1:' + server.address().port, contexto: 32768 };
    const dir = await tempDir();
    const config = join(dir, 'local.json');
    await writeFile(config, JSON.stringify({ modelos: { raciocinio: model, codigo: model, visao: model } }));
    const brief = join(dir, 'pedido.txt');
    await writeFile(brief, 'Teste.');
    const output = join(dir, 'relatorio.json');
    await assert.rejects(run(process.execPath, [script, brief, output, '1', '--config', config]), error => error.code === 2);
    const report = JSON.parse(await readFile(output, 'utf8'));
    assert.equal(report.status, 'aprovado pelos críticos com trechos truncados');
    const [first] = report.rounds;
    assert.deepEqual(first.pendentes, []);
    assert.match(first.drafts.planner, /resposta cortada no limite/);
    assert.ok(first.truncados.includes('planner:saida'));
  } finally {
    server.close();
  }
});

test('NAO_SE_APLICA só vale com a concordância do crítico par; recusado, o executor entrega', async () => {
  const offScope = ['a11y-architect', 'tdd-guide', 'planner'];
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const { messages, response_format } = JSON.parse(body);
    const input = JSON.parse(messages[1].content);
    let content;
    if (messages[0].content.includes('Validação de escopo')) {
      content = JSON.stringify({ concorda: input.executor === 'a11y-architect', motivo: 'teste' });
    } else if (response_format) {
      content = JSON.stringify(Object.fromEntries(/exatamente estas chaves: ([^\n]+)\./.exec(messages[0].content)[1].split(', ')
        .map(key => [key, { status: 'approve', criterio: 'geral', evidence: 'ok', suggestion: '' }])));
    } else {
      const canRefuse = messages[0].content.includes('NAO_SE_APLICA');
      content = offScope.includes(input.name) && canRefuse ? 'NAO_SE_APLICA: o pedido é uma exportação 3D.' : 'entrega de ' + input.name;
    }
    response.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }] }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const model = { url: 'http://127.0.0.1:' + server.address().port, contexto: 32768 };
    const dir = await tempDir();
    const config = join(dir, 'local.json');
    await writeFile(config, JSON.stringify({ modelos: { raciocinio: model, codigo: model, visao: model } }));
    const brief = join(dir, 'pedido.txt');
    await writeFile(brief, 'Exportar um cubo.');
    const output = join(dir, 'relatorio.json');
    await run(process.execPath, [script, brief, output, '2', '--config', config]);
    const report = JSON.parse(await readFile(output, 'utf8'));
    assert.equal(report.status, 'aprovado pelos críticos');
    const [first] = report.rounds;
    // Acessibilidade: crítico concordou, sai das revisões.
    assert.deepEqual(Object.keys(report.nao_aplicaveis), ['a11y-architect']);
    assert.ok(!('a11y-architect' in first.reviews['critico-acessibilidade']));
    // TDD: crítico recusou, o executor entregou na mesma rodada.
    assert.equal(first.drafts['tdd-guide'], 'entrega de tdd-guide');
    assert.deepEqual(first.escopo.map(item => [item.agente, item.concorda]), [['a11y-architect', true], ['tdd-guide', false]]);
    // planner é obrigatório: nem recebe a opção de recusar.
    assert.equal(first.drafts.planner, 'entrega de planner');
    assert.equal(first.pareceres, 12 * 11);
  } finally {
    server.close();
  }
});

test('perfil verifica comandos e repete apenas o parecer invalido', async () => {
  const reviews = [];
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const { messages, response_format } = JSON.parse(body);
    const input = JSON.parse(messages[1].content);
    let content = 'Proposta de verificacao.';
    if (response_format) {
      const [name] = Object.keys(input.drafts);
      reviews.push(name);
      const invalid = name === 'implementador-3d' && reviews.filter(item => item === name).length <= 2;
      content = invalid ? '{}' : JSON.stringify({
        [name]: { status: 'approve', criterio: input.criterios[name][0].id, evidence: 'Comando registrado.', suggestion: '' },
      });
    }
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }] }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const dir = await tempDir();
    const config = join(dir, 'local.json');
    const profile = join(dir, 'perfil.json');
    const brief = join(dir, 'pedido.txt');
    const output = join(dir, 'relatorio.json');
    const model = { url: 'http://127.0.0.1:' + server.address().port, contexto: 4096 };
    await writeFile(config, JSON.stringify({ modelos: { raciocinio: model, codigo: model, visao: model } }));
    await writeFile(brief, 'Verificar a exportacao e a medicao do cubo.');
    await writeFile(profile, JSON.stringify({ criterios: [
      { id: 'exportacao', descricao: 'Exporta apenas o cubo', executor: 'implementador-3d',
        critico: 'critico-implementacao-3d', comando: [process.execPath, '-e', 'console.log("objeto: Cubo")'] },
      { id: 'escala', descricao: 'Mede 100 cm', executor: 'revisor-visual-3d',
        critico: 'critico-visual-3d', comando: [process.execPath, '-e', 'console.error("90 cm"); process.exitCode = 1'] },
    ] }));
    await assert.rejects(run(process.execPath, [script, brief, output, '3', '--config', config, '--perfil', profile]),
      error => error.code === 2);
    const report = JSON.parse(await readFile(output, 'utf8'));
    assert.equal(report.equipe.executores.length, 4);
    assert.equal(report.equipe.criticos.length, 2);
    assert.equal(report.rounds.length, 2);
    assert.deepEqual(report.rounds.map(round => round.pareceres), [2, 2]);
    assert.deepEqual(report.rounds.map(round => round.pareceres_novos), [2, 1]);
    assert.equal(reviews.filter(name => name === 'revisor-visual-3d').length, 1);
    assert.equal(reviews.filter(name => name === 'implementador-3d').length, 3);
    assert.deepEqual(report.verificacoes.map(item => [item.criterio, item.estado, item.codigo]),
      [['exportacao', 'verificado', 0], ['escala', 'falhou', 1]]);
    assert.match(report.verificacoes[1].stderr, /90 cm/);
    assert.equal(report.rounds[1].reviews['critico-visual-3d']['revisor-visual-3d'].motivo, 'verificacao_falhou');
    assert.equal(report.status, 'impasse: verificação falhou');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('cadeia repassa a mesma versao e converte o critico anterior em operador', async () => {
  let executorReadSource = false;
  const prompts = [];
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const { messages, response_format } = JSON.parse(body);
    prompts.push(messages[1].content);
    const input = JSON.parse(messages[1].content);
    const revise = input.nivel === 2 && input.drafts.planner === 'proposta inicial';
    const wantsReference = input.nivel === 2 && !input.fontes_consultadas;
    const requestsSource = input.name === 'planner' && !input.feedback.length && !input.fontes_consultadas;
    if (input.name === 'planner' && input.fontes_consultadas?.['ref-1']?.includes('duplicacao')) executorReadSource = true;
    const content = requestsSource ? 'CONSULTAR ref-1' : wantsReference ? JSON.stringify({ consultar: 'ref-1' }) : response_format ? JSON.stringify({
      status: revise ? 'revise' : 'approve', criterio: 'simplicidade', evidence: 'Trecho revisado.',
      suggestion: revise ? 'Remova a duplicacao.' : '', executor: 'planner',
    }) : input.name === 'critico-planejamento' ? 'Remova o segundo bloco.'
      : input.feedback.length ? 'proposta corrigida' : 'proposta inicial';
    response.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }] }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const dir = await tempDir();
    const config = join(dir, 'local.json');
    const profile = join(dir, 'perfil.json');
    const brief = join(dir, 'pedido.txt');
    const output = join(dir, 'relatorio.json');
    const model = { url: 'http://127.0.0.1:' + server.address().port, contexto: 8192 };
    await writeFile(config, JSON.stringify({ modelos: { raciocinio: model, codigo: model, visao: model } }));
    await writeFile(brief, 'Simplificar o projeto.');
    await writeFile(join(dir, 'check.json'), JSON.stringify({ compilou: true }));
    await writeFile(profile, JSON.stringify({ criterios: [
      { id: 'simplicidade', descricao: 'Eliminar excesso', executor: 'planner', critico: 'critico-planejamento',
        evidencia: { arquivo: 'check.json', campo: ['compilou'], igual: true } },
    ] }));
    const reference = join(dir, 'estilo.md');
    await writeFile(reference, 'Criterio adicional para verificar duplicacao.');
    const memory = join(dir, 'memoria');
    await mkdir(join(memory, 'decisoes'), { recursive: true });
    await writeFile(join(memory, 'decisoes', 'projeto.md'), '# Projeto\n\nPreserve o contrato publico.\n');
    await run(process.execPath, [script, brief, output, '2', '--cadeia-completa', '--config', config, '--perfil', profile, '--memoria', memory, '--referencia', reference]);
    const report = JSON.parse(await readFile(output, 'utf8'));
    const [first, returned, revised, next] = report.cadeia;
    assert.equal(report.cadeia.length, 13);
    assert.equal(report.verificacoes[0].estado, 'verificado');
    assert.deepEqual(returned.consultas, ['ref-1']);
    assert.equal(report.consumo.length, 19);
    assert.ok(executorReadSource);
    assert.ok(report.consumo.every(call => call.entrada_bytes > 0 && call.saida_bytes > 0));
    assert.equal(report.memoria.contexto, 'Projeto | Preserve o contrato publico. | decisoes/projeto.md');
    assert.ok(prompts.some(text => text.includes('decisoes: Projeto | Preserve o contrato publico.')));
    assert.ok(prompts.every(text => !text.includes('decisoes/projeto.md')));
    const [note] = await readdir(join(memory, 'resultados')).then(names => names.filter(name => name.startsWith('execucao-')));
    assert.match(note, /^execucao-[0-9a-f]{12}\.md$/);
    assert.match(await readFile(join(memory, 'resultados', note), 'utf8'), /^# Workflow: .+\n\n.+: Simplificar o projeto\.\n/);
    const recorded = JSON.parse(await readFile(join(memory, report.memoria.registro), 'utf8'));
    assert.equal(recorded.relatorio, output);
    assert.equal(first.recebido.versao, returned.recebido.versao);
    assert.deepEqual(returned.operadores, ['critico-planejamento']);
    assert.equal(returned.contribuicoes[0].operador, 'critico-planejamento');
    assert.equal(revised.critico, returned.critico);
    assert.notEqual(revised.recebido.versao, returned.recebido.versao);
    assert.equal(revised.recebido.versao, next.recebido.versao);
    assert.equal(report.cadeia.at(-1).critico, 'critico-entrega');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('cadeia barra tres defeitos medidos sem gastar tokens de modelo', async () => {
  const dir = await tempDir();
  const brief = join(dir, 'pedido.txt');
  const profile = join(dir, 'perfil.json');
  const evidence = join(dir, 'asset.json');
  const expected = { objetos: ['Cubo'], dimensoes: [100, 100, 100], material: 'M_Cubo' };
  await writeFile(brief, 'Verificar a importacao do cubo.');
  await writeFile(profile, JSON.stringify({ criterios: Object.entries(expected).map(([id, igual]) => ({
    id, descricao: id, executor: 'implementador-3d', critico: 'critico-implementacao-3d',
    evidencia: { arquivo: 'asset.json', campo: [id], igual },
  })) }));
  const failures = { objetos: ['Cubo', 'Camera'], dimensoes: [90, 100, 100], material: 'M_Errado' };
  for (const [id, bad] of Object.entries(failures)) {
    const output = join(dir, id + '.json');
    await writeFile(evidence, JSON.stringify({ ...expected, [id]: bad }));
    await assert.rejects(run(process.execPath, [script, brief, output, '--cadeia', '--perfil', profile]),
      error => error.code === 2);
    const report = JSON.parse(await readFile(output, 'utf8'));
    assert.match(report.status, new RegExp(id + '$'));
    assert.deepEqual(report.consumo, []);
    assert.deepEqual(report.verificacoes.filter(item => item.estado === 'falhou').map(item => item.criterio), [id]);
  }
});

test('cadeia com perfil usa só os críticos do perfil, o par de cada executor e o de entrega por último', async () => {
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const { response_format } = JSON.parse(body);
    const content = response_format
      ? JSON.stringify({ status: 'approve', criterio: 'simplicidade', evidence: 'Trecho revisado.', suggestion: '', executor: 'planner' })
      : 'proposta inicial';
    response.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }] }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const dir = await tempDir();
    const config = join(dir, 'local.json');
    const profile = join(dir, 'perfil.json');
    const brief = join(dir, 'pedido.txt');
    const model = { url: 'http://127.0.0.1:' + server.address().port, contexto: 8192 };
    await writeFile(config, JSON.stringify({ modelos: { raciocinio: model, codigo: model, visao: model } }));
    await writeFile(brief, 'Simplificar o projeto.');
    await writeFile(profile, JSON.stringify({ criterios: [
      { id: 'simplicidade', descricao: 'Eliminar excesso', executor: 'planner', critico: 'critico-arquitetura' },
    ] }));
    const chain = async (flag, name) => {
      const output = join(dir, name);
      await run(process.execPath, [script, brief, output, '2', flag, '--config', config, '--perfil', profile]);
      return JSON.parse(await readFile(output, 'utf8'));
    };
    const selective = await chain('--cadeia', 'seletiva.json');
    assert.deepEqual(selective.cadeia.map(item => item.critico), ['critico-planejamento', 'critico-arquitetura', 'critico-entrega']);
    assert.deepEqual(selective.equipe.criticos.map(agent => agent.name), ['critico-planejamento', 'critico-arquitetura', 'critico-entrega']);
    assert.equal(selective.status, 'aprovado pelos críticos');
    const full = await chain('--cadeia-completa', 'completa.json');
    assert.equal(full.cadeia.length, 12);
    assert.equal(full.cadeia.at(-1).critico, 'critico-entrega');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

async function scriptedServer(reply) {
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const { messages, response_format } = JSON.parse(body);
    const answer = reply({ input: JSON.parse(messages[1].content), critic: Boolean(response_format) });
    if (answer.status) {
      response.statusCode = answer.status;
      return response.end('{}');
    }
    response.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: answer.content } }] }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return server;
}

async function singleModelConfig(dir, server, contexto) {
  const config = join(dir, 'local.json');
  const model = { url: 'http://127.0.0.1:' + server.address().port, contexto };
  await writeFile(config, JSON.stringify({ modelos: { raciocinio: model, codigo: model, visao: model } }));
  return config;
}

const approval = { status: 'approve', criterio: 'geral', evidence: 'Trecho revisado.', suggestion: '', executor: 'planner' };

test('JSON malformado com a palavra exportar vira pendência em vez de erro do motor', async () => {
  const server = await scriptedServer(({ critic }) => ({ content: critic ? '{"planner": exportar suporta}' : 'proposta' }));
  try {
    const dir = await tempDir();
    const config = await singleModelConfig(dir, server, 8192);
    const profile = join(dir, 'perfil.json');
    const brief = join(dir, 'pedido.txt');
    const output = join(dir, 'relatorio.json');
    await writeFile(brief, 'Planejar a entrega.');
    await writeFile(profile, JSON.stringify({ criterios: [
      { id: 'plano', descricao: 'Plano coerente', executor: 'planner', critico: 'critico-planejamento' },
    ] }));
    await assert.rejects(run(process.execPath, [script, brief, output, '1', '--config', config, '--perfil', profile]),
      error => error.code === 2);
    const report = JSON.parse(await readFile(output, 'utf8'));
    assert.equal(report.status, 'impasse: limite de rodadas atingido');
    assert.equal(report.rounds[0].reviews['critico-planejamento'].planner.motivo, 'parecer_invalido');
    assert.match(report.rounds[0].pendentes[0].motivo, /exportar/);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('cadeia registra pendências e trechos truncados e não aprova limpo com entrada truncada', async () => {
  let failing = false;
  const server = await scriptedServer(({ critic }) => (critic ? { content: JSON.stringify(approval) }
    : failing ? { status: 500 } : { content: 'proposta curta' }));
  try {
    const dir = await tempDir();
    const config = await singleModelConfig(dir, server, 8192);
    const profile = join(dir, 'perfil.json');
    const brief = join(dir, 'pedido.txt');
    await writeFile(brief, 'requisito '.repeat(1000));
    await writeFile(profile, JSON.stringify({ criterios: [
      { id: 'arquitetura', descricao: 'Arquitetura coerente', executor: 'architect', critico: 'critico-arquitetura' },
    ] }));
    const chain = async name => {
      const output = join(dir, name);
      await assert.rejects(run(process.execPath, [script, brief, output, '1', '--cadeia', '--config', config, '--perfil', profile]),
        error => error.code === 2);
      return JSON.parse(await readFile(output, 'utf8'));
    };
    const truncated = await chain('truncado.json');
    assert.equal(truncated.status, 'aprovado pelos críticos com trechos truncados');
    assert.deepEqual(truncated.truncados, ['architect']);
    assert.deepEqual(truncated.pendencias, []);

    failing = true;
    const stuck = await chain('pendente.json');
    assert.match(stuck.status, /^impasse: entrega incompleta de planner \(.*HTTP 500/);
    assert.deepEqual(stuck.pendencias.map(item => item.agente), ['planner']);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('motor encerrado recusa novos modelos e o encerramento alcança o processo atrás de um wrapper', async () => {
  const dir = await tempDir();
  const url = 'http://127.0.0.1:' + await freePort();
  const wrapper = 'const { spawn } = require("node:child_process"); spawn(process.execPath, process.argv.slice(1), { stdio: "inherit" });';
  const engine = new EngineManager({ local: {
    url, contexto: 2048,
    comando: [process.execPath, '-e', wrapper, '--', fixture, '--port', '{porta}', '--nome', 'local', '--log', join(dir, 'm.log'), '--contexto', '{contexto}'],
  } }, { stopTimeoutMs: 5_000 });
  await engine.use('local');
  assert.equal(await portAnswers(url), true);
  await engine.close();
  assert.equal(await portAnswers(url), false, 'o servidor atrás do wrapper continuou vivo');
  await assert.rejects(engine.use('local'), EngineError);
  await assert.rejects(engine.start('local'), EngineError);
  assert.equal(await portAnswers(url), false);
});

test('comando que não inicia fica como não executado e o motivo chega ao relatório', async () => {
  const server = await scriptedServer(({ input, critic }) => ({ content: critic
    ? JSON.stringify(Object.fromEntries(Object.keys(input.drafts).map(name => [name, approval]))) : 'proposta' }));
  try {
    const dir = await tempDir();
    const config = await singleModelConfig(dir, server, 8192);
    const profile = join(dir, 'perfil.json');
    const brief = join(dir, 'pedido.txt');
    const output = join(dir, 'relatorio.json');
    await writeFile(brief, 'Planejar a entrega.');
    await writeFile(profile, JSON.stringify({ criterios: [
      { id: 'plano', descricao: 'Plano coerente', executor: 'planner', critico: 'critico-planejamento', comando: ['workflow-comando-inexistente'] },
    ] }));
    await assert.rejects(run(process.execPath, [script, brief, output, '1', '--config', config, '--perfil', profile]),
      error => error.code === 2);
    const report = JSON.parse(await readFile(output, 'utf8'));
    assert.deepEqual([report.verificacoes[0].estado, report.verificacoes[0].codigo], ['nao_executado', null]);
    assert.match(report.criterios[0].saida, /comando não pôde ser executado/);
    assert.equal(report.rounds[0].reviews['critico-planejamento'].planner.motivo, 'verificacao_nao_executada');
    assert.equal(report.status, 'impasse: verificação não pôde ser executada');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('no Windows o comando do critério é procurado só nas pastas absolutas do PATH', async () => {
  const dir = await tempDir();
  await writeFile(join(dir, 'ferramenta.cmd'), '@echo off\r\necho rodou %1\r\n');
  const env = { PATH: ['.', 'relativa', dir].join(delimiter) };
  assert.equal(findCommand('ferramenta', env, 'win32'), join(dir, 'ferramenta.cmd'));
  assert.equal(findCommand('ferramenta', { PATH: ['.', 'relativa'].join(delimiter) }, 'win32'), null);
  assert.equal(findCommand(join(dir, 'ferramenta.cmd'), {}, 'win32'), join(dir, 'ferramenta.cmd'));
  assert.equal(findCommand('ferramenta', {}, 'linux'), 'ferramenta');
});

test('arquivo .cmd roda pelo interpretador do sistema e recusa argumentos especiais', { skip: process.platform !== 'win32' }, async () => {
  const dir = await tempDir();
  await writeFile(join(dir, 'ferramenta.cmd'), '@echo off\r\necho rodou %1\r\n');
  const [safe, unsafe] = await collectEvidence({ cwd: dir, criteria: [
    { id: 'seguro', comando: ['ferramenta', 'abc'] },
    { id: 'inseguro', comando: ['ferramenta', 'a&b'] },
  ] }, { env: { PATH: dir } });
  assert.deepEqual([safe.estado, safe.stdout.trim()], ['verificado', 'rodou abc']);
  assert.equal(unsafe.estado, 'nao_executado');
  assert.match(unsafe.erro, /comando não pôde ser executado/);
});

test('JSON salvo com BOM é lido no perfil, na evidência e na configuração', async () => {
  const dir = await tempDir();
  const bom = '\uFEFF';
  const config = join(dir, 'local.json');
  const profile = join(dir, 'perfil.json');
  await writeFile(config, bom + JSON.stringify({ atribuicoes: { planner: 'codigo' } }));
  await writeFile(join(dir, 'check.json'), bom + JSON.stringify({ compilou: true }));
  await writeFile(profile, bom + JSON.stringify({ criterios: [
    { id: 'plano', descricao: 'Plano coerente', executor: 'planner', critico: 'critico-planejamento',
      evidencia: { arquivo: 'check.json', campo: ['compilou'], igual: true } },
  ] }));
  const catalog = await loadCatalog({ configPath: config });
  assert.equal(catalog.executors.find(agent => agent.name === 'planner').model, 'codigo');
  const [result] = await collectEvidence(await loadProfile(profile, catalog));
  assert.equal(result.estado, 'verificado');
});

test('perfil recusa pasta e arquivo de evidência fora da pasta do perfil', async () => {
  const dir = await tempDir();
  await mkdir(join(dir, 'projeto', 'sub'), { recursive: true });
  const catalog = await loadCatalog();
  const profile = join(dir, 'projeto', 'perfil.json');
  const load = async (pasta, arquivo) => {
    await writeFile(profile, JSON.stringify({ pasta, criterios: [
      { id: 'plano', descricao: 'Plano coerente', executor: 'planner', critico: 'critico-planejamento',
        evidencia: { arquivo, campo: ['ok'], igual: true } },
    ] }));
    return loadProfile(profile, catalog);
  };
  assert.equal((await load('sub', 'medida.json')).cwd, join(dir, 'projeto', 'sub'));
  assert.equal((await load(undefined, 'sub/medida.json')).cwd, join(dir, 'projeto'));
  await assert.rejects(load('..', 'medida.json'), /dentro da pasta do perfil/);
  await assert.rejects(load(dir, 'medida.json'), /dentro da pasta do perfil/);
  await assert.rejects(load('sub', '../../fora.json'), /dentro da pasta do projeto/);
  await assert.rejects(load('sub', join(dir, 'fora.json')), /dentro da pasta do projeto/);
});

test('o benchmark de tokens apaga a pasta temporária que criou', async () => {
  const temp = await tempDir();
  await run(process.execPath, [join(pluginRoot, 'scripts', 'benchmark-tokens.mjs')],
    { env: { ...process.env, TEMP: temp, TMP: temp, TMPDIR: temp }, maxBuffer: 8 * 1024 * 1024 });
  assert.deepEqual(await readdir(temp), []);
});
