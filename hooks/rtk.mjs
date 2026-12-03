#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pluginRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const bundled = join(pluginRoot, 'library', 'tools', 'rtk', 'rtk.exe');
const canRunBundled = process.platform === 'win32' && process.arch === 'x64' && existsSync(bundled);

const names = process.platform === 'win32' ? ['rtk.exe', 'rtk.cmd'] : ['rtk'];
const onPath = (process.env.PATH ?? '').split(delimiter)
  .some(folder => folder && names.some(name => existsSync(join(folder, name))));

const executable = onPath ? 'rtk' : canRunBundled ? bundled : null;
if (executable) {
  const result = spawnSync(executable, ['hook', 'claude'], {
    input: readFileSync(0), encoding: 'utf8', timeout: 4000, windowsHide: true,
  });
  let answer = (result.stdout ?? '').trim();
  if (result.status === 0 && answer) {
    let reply = null;
    try { reply = JSON.parse(answer); } catch { answer = ''; }
    const command = reply?.hookSpecificOutput?.updatedInput?.command;
    if (!onPath && command) {
      const quoted = `"${bundled.replace(/\\/g, '/')}" `;
      reply.hookSpecificOutput.updatedInput.command = command.replace(/(^|&&\s*|\|\|\s*|;\s*|\|\s*)rtk /g, `$1${quoted}`);
      answer = JSON.stringify(reply);
    }
    if (answer) console.log(answer);
  }
}
