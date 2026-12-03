#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';

const names = process.platform === 'win32' ? ['rtk.exe', 'rtk.cmd'] : ['rtk'];
const installed = (process.env.PATH ?? '').split(delimiter)
  .some(folder => folder && names.some(name => existsSync(join(folder, name))));

if (installed) {
  const result = spawnSync('rtk', ['hook', 'claude'], {
    input: readFileSync(0), encoding: 'utf8', timeout: 4000, windowsHide: true,
  });
  const answer = (result.stdout ?? '').trim();
  const valid = () => { try { return Boolean(JSON.parse(answer)); } catch { return false; } };
  if (result.status === 0 && answer && valid()) console.log(answer);
}
