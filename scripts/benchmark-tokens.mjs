import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const dir = await mkdtemp(join(tmpdir(), 'workflow-tokens-'));
const root = fileURLToPath(new URL('../', import.meta.url));
const script = join(root, 'scripts', 'revisao-local.mjs');
const brief = join(dir, 'pedido.txt');
const task = [
  'Exporte do Blender um cubo de 1 m como FBX e importe como Static Mesh em /Game/Teste/SM_Cubo.',
  'Verifique que apenas o cubo foi exportado, que a malha mede 100 cm em cada eixo e tem o slot M_Cubo.',
  'Confira no render o cubo centralizado com material visivel.',
].join('\n');
const sources = [
  ['router/SKILL.md', 38],
  ['skills/disciplines/create-game-assets/SKILL.md', 36],
  ['skills/unreal/unreal-blueprints/SKILL.md', 30],
];
const excerpts = await Promise.all(sources.map(async ([path, lines]) => {
  const raw = await readFile(join(root, 'library', 'gamedev', path), 'utf8');
  return raw.split(/\r?\n/).slice(0, lines).join('\n').trim();
}));
const skills = excerpts.join('\n\n');
const context = task + '\n\nContexto comum de skills:\n' + skills;
await writeFile(brief, context);
const coreBrief = join(dir, 'pedido-base.txt');
await writeFile(coreBrief, task);
const references = await Promise.all(excerpts.map(async (text, index) => {
  const path = join(dir, sources[index][0].split('/').at(-2) + '.md');
  await writeFile(path, text);
  return path;
}));
const captures = {};
const asset = 'implementador-3d';
let sample;
let revision;
const server = createServer(async (request, response) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  const { messages, response_format } = JSON.parse(body);
  const input = JSON.parse(messages[1].content);
  const item = (name, draft, canRevise) => {
    const needsChange = revision && canRevise && name === asset && draft?.includes('use_selection=False');
    return {
      status: needsChange ? 'revise' : 'approve',
      criterio: 'exportacao',
      evidence: needsChange ? 'A proposta exporta objetos nao selecionados.' : 'Proposta consistente no teste controlado.',
      suggestion: needsChange ? 'Selecione apenas o cubo e altere use_selection para True.' : '',
    };
  };
  let output;
  if (input.reviewManual) {
    output = JSON.stringify(item(asset, input.draft, true));
  } else if (response_format && input.nivel) {
    output = sample.endsWith('cadeia-contexto') && input.nivel === 2 && !input.fontes_consultadas
      ? JSON.stringify({ consultar: 'ref-2' })
      : JSON.stringify({ ...item(asset, input.drafts[asset], input.nivel === 2), executor: asset });
  } else if (response_format) {
    output = JSON.stringify(Object.fromEntries(Object.entries(input.drafts).map(([name,draft]) => [name,item(name,draft,true)])));
  } else if (input.name === asset) {
    const corrected = input.feedback?.length > 0 || !revision;
    output = 'Selecionar exclusivamente o objeto Cubo. bpy.ops.export_scene.fbx(filepath="cubo.fbx", use_selection='
      + (corrected ? 'True' : 'False') + '). Verificar dimensoes e material no Unreal.';
  } else {
    output = 'Contribuicao de ' + input.name + '. Verificar o requisito do projeto e registrar a evidencia no relatorio.';
  }
  captures[sample].calls.push({system: messages[0].content, user: messages[1].content, output});
  response.setHeader('content-type', 'application/json');
  response.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: output } }] }));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
try {
  const config = join(dir,'config.json');
  const profile = join(dir,'perfil.json');
  const model = { url: 'http://127.0.0.1:' + server.address().port, contexto: 32768 };
  await writeFile(config,JSON.stringify({ modelos: { raciocinio: model, codigo: model, visao: model } }));
  await writeFile(profile,JSON.stringify({ criterios: [
    {id:'exportacao',descricao:'Exportar apenas Cubo e validar dimensoes e material no Unreal',executor:asset,critico:'critico-implementacao-3d'},
    {id:'render',descricao:'Verificar centralizacao e material no render',executor:'revisor-visual-3d',critico:'critico-visual-3d'},
  ] }));
  async function manualRequest(system, input) {
    const response = await fetch(model.url + '/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'system', content: system },
        { role: 'user', content: JSON.stringify(input) }] }),
    });
    if (!response.ok) throw new Error('Falha no servidor simulado');
    return (await response.json()).choices[0].message.content;
  }
  for (revision of [false,true]) {
    sample = (revision ? 'correcao/' : 'direta/') + 'manual';
    captures[sample] = { calls: [], pareceres: 0 };
    const plan = await manualRequest('Identifique a engine e prepare a verificacao.', { brief: context, name: 'planner' });
    const implement = feedback => manualRequest('Proponha o fluxo Blender para Unreal.', { brief: context, plan, name: asset, feedback });
    const review = async draft => {
      const visual = await manualRequest('Proponha a verificacao visual.', { brief: context, draft, name: 'revisor-visual-3d' });
      captures[sample].pareceres++;
      return JSON.parse(await manualRequest('Revise a proposta e as verificacoes.', { brief: context, draft, visual, reviewManual: true }));
    };
    let verdict = await review(await implement([]));
    if (verdict.status === 'revise') verdict = await review(await implement([verdict]));
    captures[sample].status = verdict.status;
    for (const [mode,opts] of [
      ['cruzada',[]], ['seletiva',['--perfil',profile]], ['cadeia',['--cadeia','--perfil',profile]],
      ['cadeia-contexto',['--cadeia','--perfil',profile,...references.flatMap(path => ['--referencia', path])]],
      ['completa/cadeia',['--cadeia-completa','--perfil',profile]],
      ['completa/cadeia-contexto',['--cadeia-completa','--perfil',profile,...references.flatMap(path => ['--referencia', path])]],
    ]) {
      sample = (revision ? 'correcao/' : 'direta/')+mode;
      captures[sample]={calls:[]};
      const output=join(dir,sample.replaceAll('/','-')+'.json');
      await run(process.execPath,[script,mode.endsWith('cadeia-contexto') ? coreBrief : brief,output,'3','--config',config,...opts]);
      const report=JSON.parse(await readFile(output,'utf8'));
      captures[sample].status=report.status;
      captures[sample].pareceres=report.cadeia?.length ?? report.rounds.reduce((sum,r)=>sum+(r.pareceres_novos??r.pareceres),0);
    }
  }
  const bytes = text => Buffer.byteLength(text, 'utf8');
  const approx = text => Math.ceil(bytes(text) / 3);
  const results = Object.entries(captures).map(([scenario, sample]) => ({
    scenario, chamadas: sample.calls.length, pareceres: sample.pareceres,
    entrada: sample.calls.reduce((sum, c) => sum + approx(c.system) + approx(c.user), 0),
    saida: sample.calls.reduce((sum, c) => sum + approx(c.output), 0),
    bytes: sample.calls.reduce((sum, c) => sum + bytes(c.system) + bytes(c.user) + bytes(c.output), 0),
    status: sample.status,
  }));
  if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(captures), { flag: 'wx' });
  console.log(JSON.stringify(results, null, 2));
} finally {
  await new Promise(resolve => server.close(resolve));
  await rm(dir, { recursive: true, force: true });
}
