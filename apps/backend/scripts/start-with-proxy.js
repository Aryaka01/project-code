const { spawn } = require('child_process');

const watchMode = process.argv.includes('--watch');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const backendArgs = watchMode ? ['run', 'start:dev:api'] : ['run', 'start:api'];
const proxyArgs = ['run', 'start:frs-proxy'];

const backend = spawn(`${npmCmd} ${backendArgs.join(' ')}`, {
  stdio: 'inherit',
  shell: true,
  env: process.env,
});

const proxy = spawn(`${npmCmd} ${proxyArgs.join(' ')}`, {
  stdio: 'inherit',
  shell: true,
  env: process.env,
});

let exiting = false;

const shutdown = (signal) => {
  if (exiting) return;
  exiting = true;

  if (!backend.killed) backend.kill(signal);
  if (!proxy.killed) proxy.kill(signal);
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

const handleExit = (name, code) => {
  if (exiting) return;

  if (code !== 0) {
    console.error(`[start-with-proxy] ${name} exited with code ${code}`);
  }

  shutdown('SIGTERM');
  process.exit(code ?? 0);
};

backend.on('exit', (code) => handleExit('backend', code));
proxy.on('exit', (code) => handleExit('frs-proxy', code));
