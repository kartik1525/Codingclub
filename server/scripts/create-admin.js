import { randomUUID } from 'node:crypto';
import { stdin, stdout, stderr } from 'node:process';
import { emitKeypressEvents } from 'node:readline';
import { createInterface } from 'node:readline/promises';
import { z } from 'zod';
import { closeDatabase, connectDatabase } from '../src/config/database.js';
import { loadEnvironment } from '../src/config/env.js';
import { createLogger } from '../src/config/logger.js';
import { bootstrapAdministrator } from '../src/services/administrators.js';
import { ApiError } from '../src/utils/api-response.js';
import { email, fullName, password } from '../src/validators/auth.js';

function hiddenInput(label) {
  return new Promise((resolve, reject) => {
    const wasRaw = stdin.isRaw;
    let value = '';
    function finish(interrupted) {
      stdin.off('keypress', onKey);
      stdin.setRawMode(wasRaw);
      stdin.pause();
      stdout.write('\n');
      if (interrupted) reject(new ApiError(400, 'CANCELLED', 'Administrator provisioning cancelled.'));
      else resolve(value);
    }
    function onKey(characters, key = {}) {
      if (key.ctrl && ['c', 'd'].includes(key.name)) return finish(true);
      if (key.name === 'return' || key.name === 'enter') return finish(false);
      if (key.name === 'backspace') value = [...value].slice(0, -1).join('');
      else if (!key.ctrl && !key.meta && characters && !/[\u0000-\u001f\u007f]/u.test(characters)) value = [...value, ...characters].slice(0, 129).join('');
    }
    emitKeypressEvents(stdin);
    stdin.setRawMode(true);
    stdout.write(label);
    stdin.on('keypress', onKey);
    stdin.resume();
  });
}

async function promptDetails() {
  const terminal = createInterface({ input: stdin, output: stdout, terminal: true });
  let name;
  let address;
  const abort = new AbortController();
  terminal.once('SIGINT', () => abort.abort());
  try {
    name = fullName.parse(await terminal.question('Full name: ', { signal: abort.signal }));
    address = email.parse(await terminal.question('Email: ', { signal: abort.signal }));
  } finally {
    terminal.close();
  }
  const chosen = password.parse(await hiddenInput('Password (15–128 characters, hidden): '));
  const confirmation = await hiddenInput('Confirm password (hidden): ');
  if (chosen !== confirmation) throw new ApiError(400, 'PASSWORD_MISMATCH', 'The passwords did not match.');
  return { fullName: name, email: address, password: chosen };
}

try {
  if (!stdin.isTTY || !stdout.isTTY || process.argv.length !== 2) {
    throw new ApiError(400, 'INTERACTIVE_REQUIRED', 'Run administrator provisioning in an interactive terminal without arguments.');
  }
  const config = loadEnvironment();
  const details = await promptDetails();
  await connectDatabase(config.mongoUri, createLogger(config.logLevel));
  await bootstrapAdministrator(details, randomUUID());
  stdout.write('Initial Super Admin provisioned.\n');
} catch (error) {
  const message = error instanceof ApiError ? error.message
    : error.name === 'AbortError' ? 'Administrator provisioning cancelled.'
    : error instanceof z.ZodError ? 'Provide a valid name, email and password of 15–128 characters.'
    : error.code === 11000 ? 'An administrator with that email already exists.'
    : 'Provisioning failed. Check server/.env, MongoDB connectivity, transaction support and database preparation.';
  stderr.write(`${message}\n`);
  process.exitCode = 1;
} finally {
  await closeDatabase().catch(() => { process.exitCode = 1; });
}
