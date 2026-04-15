const path = require('path');
const { spawn } = require('child_process');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const watchMode = process.argv.includes('--watch');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const backendArgs = watchMode ? ['run', 'start:dev:api'] : ['run', 'start:api'];
const proxyArgs = ['run', 'start:frs-proxy'];

const apiKey = process.env.FRS_BAP_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
const enableFrsProxyFlag = (process.env.ENABLE_FRS_PROXY || '').toLowerCase();
const proxyExplicitlyDisabled = ['0', 'false', 'no', 'off'].includes(enableFrsProxyFlag);
const proxyExplicitlyEnabled = ['1', 'true', 'yes', 'on'].includes(enableFrsProxyFlag);
const shouldStartProxy = !proxyExplicitlyDisabled && (proxyExplicitlyEnabled || Boolean(apiKey));

const spawnNpm = (args) =>
  spawn(`${npmCmd} ${args.join(' ')}`, {
    stdio: 'inherit',
    shell: true,
    env: process.env,
  });

const backend = spawnNpm(backendArgs);
const proxy = shouldStartProxy ? spawnNpm(proxyArgs) : null;

if (!shouldStartProxy) {
  console.log(
    '[start-with-proxy] Skipping FRS proxy. Set ENABLE_FRS_PROXY=true and FRS_BAP_GEMINI_API_KEY in apps/backend/.env to enable it.',
  );
}

let exiting = false;

const shutdown = (signal) => {
  if (exiting) return;
  exiting = true;

  if (!backend.killed) backend.kill(signal);
  if (proxy && !proxy.killed) proxy.kill(signal);
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

backend.on('exit', (code) => {
  if (exiting) return;

  if (code !== 0) {
    console.error(`[start-with-proxy] backend exited with code ${code}`);
  }

  shutdown('SIGTERM');
  process.exit(code ?? 0);
});

if (proxy) {
  proxy.on('exit', (code) => {
    if (exiting) return;

    if (code !== 0) {
      console.warn(
        `[start-with-proxy] frs-proxy exited with code ${code}. Backend is still running.`,
      );
    }
  });
}
