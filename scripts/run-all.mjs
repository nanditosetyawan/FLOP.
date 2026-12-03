import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';

function startService(name, prefix, script) {
  const proc = spawn(isWin ? 'npm.cmd' : 'npm', ['--prefix', prefix, 'run', script], {
    stdio: 'inherit',
    shell: isWin,
  });
  proc.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  return proc;
}

const mocks = startService('flop-external-mocks', 'flop-external-mocks', 'dev');
const api = startService('flop-payment-api', 'flop-payment-api', 'dev');
const client = startService('flop-client', 'flop-client', 'dev');

function shutdown() {
  for (const child of [mocks, api, client]) {
    if (!child.killed) child.kill();
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

