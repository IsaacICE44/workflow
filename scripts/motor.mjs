import { spawn } from 'node:child_process';
import { access, constants } from 'node:fs/promises';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function healthy(url) {
  try {
    const response = await fetch(url + '/health', { redirect: 'error', signal: AbortSignal.timeout(2_000) });
    return response.ok;
  } catch {
    return false;
  }
}

async function answering(url) {
  try {
    await fetch(url + '/health', { redirect: 'error', signal: AbortSignal.timeout(2_000) });
    return true;
  } catch {
    return false;
  }
}

export class EngineError extends Error {}

const HEALTHY_STREAK_TO_TRUST_OWN_SERVER = 2;

function signalProcessGroup(child, signal) {
  try {
    process.kill(-child.pid, signal);
  } catch {
    child.kill(signal);
  }
}

export class EngineManager {
  constructor(models, { log = () => {}, startTimeoutMs = 300_000, stopTimeoutMs = 15_000 } = {}) {
    this.models = models;
    this.log = log;
    this.startTimeoutMs = startTimeoutMs;
    this.stopTimeoutMs = stopTimeoutMs;
    this.current = null;
    this.child = null;
    this.closed = false;
  }

  close() {
    this.closed = true;
    return this.stop();
  }

  assertOpen() {
    if (this.closed) throw new EngineError('O motor foi encerrado e não aceita novos modelos nesta execução.');
  }

  async use(key) {
    this.assertOpen();
    const model = this.models[key];
    if (!model.comando) {
      await this.stop();
      return;
    }
    if (this.current === key && this.child && this.child.exitCode === null) return;
    await this.stop();
    await this.start(key);
  }

  async start(key) {
    this.assertOpen();
    const model = this.models[key];
    if (model.arquivo) {
      try {
        await access(model.arquivo, constants.R_OK);
      } catch {
        throw new EngineError('O arquivo do modelo ' + key + ' não pode ser lido: ' + model.arquivo
          + '. Confira o caminho real da pasta de pesos.');
      }
    }
    if (await answering(model.url)) {
      throw new EngineError('A porta de ' + model.url + ' já está em uso. Encerre o servidor que está nela '
        + '(pode ser um llama-server de uma execução anterior) antes de carregar o modelo ' + key + '.');
    }
    const port = new URL(model.url).port;
    const fill = value => String(value)
      .replaceAll('{arquivo}', model.arquivo ?? '')
      .replaceAll('{porta}', port)
      .replaceAll('{contexto}', String(model.contexto));
    const [command, ...args] = model.comando.map(fill);
    const started = Date.now();
    const child = spawn(command, args, {
      stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true, detached: process.platform !== 'win32',
    });
    let stderr = '';
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-4000); });
    this.exited = new Promise(resolve => child.once('exit', resolve));
    const failed = new Promise((_, reject) => child.once('error', error => reject(
      new EngineError('Não foi possível iniciar o motor do modelo ' + key + ': ' + error.message))));
    failed.catch(() => {});
    this.child = child;
    this.current = key;
    this.log({ evento: 'iniciar', modelo: key, pid: child.pid });

    const deadline = started + this.startTimeoutMs;
    const ready = (async () => {
      let streak = 0;
      while (Date.now() < deadline) {
        if (child.exitCode !== null) {
          throw new EngineError('O motor do modelo ' + key + ' encerrou ao carregar (código ' + child.exitCode + ').'
            + (stderr.trim() ? '\n' + stderr.trim().split('\n').slice(-5).join('\n') : ''));
        }
        streak = (await healthy(model.url)) && child.exitCode === null ? streak + 1 : 0;
        if (streak >= HEALTHY_STREAK_TO_TRUST_OWN_SERVER) return;
        await sleep(250);
      }
      throw new EngineError('O motor do modelo ' + key + ' não ficou pronto em ' + this.startTimeoutMs / 1000 + ' s.');
    })();
    try {
      await Promise.race([ready, failed]);
    } catch (error) {
      await this.stop().catch(() => {});
      throw error;
    }
    this.log({ evento: 'pronto', modelo: key, segundos: Math.round((Date.now() - started) / 100) / 10 });
  }

  async stop() {
    const { child, current } = this;
    this.child = null;
    this.current = null;
    if (!child) return;
    if (child.pid !== undefined && child.exitCode === null && child.signalCode === null) {
      if (process.platform === 'win32') {
        await new Promise(resolve => {
          const treeKiller = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
          treeKiller.once('exit', resolve);
          treeKiller.once('error', () => { child.kill(); resolve(); });
        });
      } else {
        signalProcessGroup(child, 'SIGTERM');
      }
      const timedOut = await Promise.race([this.exited.then(() => false), sleep(this.stopTimeoutMs).then(() => true)]);
      if (timedOut) {
        if (process.platform === 'win32') child.kill('SIGKILL');
        else signalProcessGroup(child, 'SIGKILL');
        throw new EngineError('O motor do modelo ' + current + ' (PID ' + child.pid + ') não encerrou em '
          + this.stopTimeoutMs / 1000 + ' s. Encerre-o manualmente antes de continuar.');
      }
    }
    const url = this.models[current].url;
    const deadline = Date.now() + this.stopTimeoutMs;
    while (await answering(url)) {
      if (Date.now() > deadline) {
        throw new EngineError('A porta de ' + url + ' continua respondendo depois de encerrar o modelo ' + current
          + '. Pode haver um processo órfão usando memória da GPU.');
      }
      await sleep(250);
    }
    this.log({ evento: 'encerrar', modelo: current });
  }
}
