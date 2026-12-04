#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';

const name = process.platform === 'win32' ? 'rtk.exe' : 'rtk';
const command = (process.env.PATH ?? '').split(delimiter)
  .filter(folder => isAbsolute(folder)).map(folder => join(folder, name)).find(path => existsSync(path));

function rewritten(answer) {
  try {
    const rewrite = JSON.parse(answer).hookSpecificOutput?.updatedInput?.command;
    return typeof rewrite === 'string' && rewrite.trim() ? rewrite : null;
  } catch {
    return null;
  }
}

if (command) {
  const result = spawnSync(command, ['hook', 'claude'], {
    input: readFileSync(0), encoding: 'utf8', timeout: 4000, windowsHide: true,
  });
  const rewrite = result.status === 0 ? rewritten(result.stdout ?? '') : null;
  if (rewrite) {
    console.log(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecisionReason: 'Comando reescrito pelo RTK', updatedInput: { command: rewrite } },
    }));
  }
}
