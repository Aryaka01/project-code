const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { spawnSync } = require('child_process');

const backendRoot = path.resolve(__dirname, '..');
const envPath = path.join(backendRoot, '.env');

if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const apiKey = process.env.FRS_BAP_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('[frs-proxy] Missing API key. Set FRS_BAP_GEMINI_API_KEY (or GEMINI_API_KEY) in apps/backend/.env');
  process.exit(1);
}

process.env.FRS_BAP_GEMINI_API_KEY = apiKey;
process.env.FRS_BAP_PROXY_PORT = process.env.FRS_BAP_PROXY_PORT || process.env.GEMINI_PROXY_PORT || '3011';

const frsRoot = path.resolve(backendRoot, '..', '..', 'srs-to-bap-srs');
const proxyScriptPath = path.resolve(backendRoot, '..', '..', 'srs-to-bap-srs', 'proxy', 'gemini_proxy.js');

function ensureFrsRuntimeDeps() {
  const requiredModules = [
    path.join(frsRoot, 'node_modules', 'docx', 'package.json'),
    path.join(frsRoot, 'node_modules', 'pdf-lib', 'package.json'),
    path.join(frsRoot, 'node_modules', '@pdf-lib', 'fontkit', 'package.json'),
  ];

  const allPresent = requiredModules.every((p) => fs.existsSync(p));
  if (allPresent) return;

  if (!fs.existsSync(path.join(frsRoot, 'package.json'))) {
    console.error(`[frs-proxy] package.json not found at ${frsRoot}`);
    process.exit(1);
  }

  console.log('[frs-proxy] Installing missing srs-to-bap-srs dependencies (docx/pdf-lib)...');
  const npmExecPath = process.env.npm_execpath;
  const install = npmExecPath
    ? spawnSync(process.execPath, [npmExecPath, 'install', '--no-audit', '--no-fund'], {
      cwd: frsRoot,
      stdio: 'inherit',
      shell: false,
      env: process.env,
    })
    : spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', '--no-audit', '--no-fund'], {
      cwd: frsRoot,
      stdio: 'inherit',
      shell: true,
      env: process.env,
    });

  if (install.error) {
    console.error(`[frs-proxy] Failed to execute npm install: ${install.error.message}`);
    process.exit(1);
  }

  if (install.status !== 0) {
    if (install.signal) {
      console.error(`[frs-proxy] npm install terminated by signal: ${install.signal}`);
    }
    console.error('[frs-proxy] Failed to install dependencies in srs-to-bap-srs.');
    process.exit(1);
  }
}

ensureFrsRuntimeDeps();

if (!fs.existsSync(proxyScriptPath)) {
  console.error(`[frs-proxy] Proxy script not found at ${proxyScriptPath}`);
  process.exit(1);
}

console.log(`[frs-proxy] Starting proxy on port ${process.env.FRS_BAP_PROXY_PORT}`);
require(proxyScriptPath);
