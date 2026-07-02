#!/usr/bin/env node
/**
 * LAN Deploy Script — multi-fps
 *
 * Builds the client, then starts both the game server and the Vite preview server
 * bound to ALL network interfaces (0.0.0.0) so any device on the same WiFi/LAN
 * can connect by opening the printed URL.
 *
 * ADMIN ONLY — requires the correct ADMIN_PASSWORD from .env before doing anything.
 *
 * Usage:
 *   node scripts/lan-deploy.mjs
 *   or: npm run lan
 */

import os from 'os';
import { execSync, spawn } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { createInterface } from 'readline';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

// ─── Config ──────────────────────────────────────────────────────────────────
const GAME_SERVER_PORT = 3001;
const CLIENT_PORT = 8080;

// ─── Load .env ────────────────────────────────────────────────────────────────
function loadEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!existsSync(envPath)) return {};
  const lines = readFileSync(envPath, 'utf8').split('\n');
  console.log(lines);
  const env = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    env[key] = val;
  }
  console.log(env)
  return env;
}

// ─── Detect LAN IP ────────────────────────────────────────────────────────────
function getLanIp() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] ?? []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

// ─── Minimal terminal QR code (URL-safe, ASCII blocks) ───────────────────────
// Uses qrencode if available, otherwise prints a plain URL box.
function printQr(url) {
  try {
    // Try qrencode (optional, works if installed)
    const qr = execSync(`qrencode -t ANSIUTF8 "${url}" 2>nul`, { encoding: 'utf8' });
    console.log(qr);
    return;
  } catch { }

  // Fallback: pretty box with the URL
  const line = '─'.repeat(url.length + 4);
  console.log(`\n  ┌${line}┐`);
  console.log(`  │  📱 ${url}  │`);
  console.log(`  └${line}┘\n`);
}

// ─── Colour helpers ───────────────────────────────────────────────────────────
const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  grey: '\x1b[90m',
};

function banner(text) {
  const pad = '═'.repeat(text.length + 4);
  console.log(`\n${C.cyan}${C.bold}╔${pad}╗`);
  console.log(`║  ${text}  ║`);
  console.log(`╚${pad}╝${C.reset}\n`);
}

// ─── Prompt password ──────────────────────────────────────────────────────────
async function promptPassword() {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  return new Promise((resolve) => {
    process.stderr.write(`${C.yellow}🔐 Admin Password: ${C.reset}`);
    // Hide input on supported terminals
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
      let pw = '';
      process.stdin.on('data', function handler(chunk) {
        const ch = chunk.toString();
        if (ch === '\r' || ch === '\n') {
          process.stdin.setRawMode(false);
          process.stdin.removeListener('data', handler);
          process.stderr.write('\n');
          rl.close();
          resolve(pw);
        } else if (ch === '\x7f') {
          pw = pw.slice(0, -1);
        } else if (ch === '\x03') {
          process.exit(0);
        } else {
          pw += ch;
          process.stderr.write('*');
        }
      });
    } else {
      rl.question('', (answer) => {
        rl.close();
        resolve(answer.trim());
      });
    }
  });
}

// ─── Main ─────────────────────────────────────────────────────────────────────
(async () => {
  banner('multi-fps  LAN Deploy');

  // 1. Load env and get expected password
  const env = loadEnv();
  const expectedPassword = env.ADMIN_PASSWORD ?? process.env.ADMIN_PASSWORD;
  console.log(expectedPassword)
  if (!expectedPassword || expectedPassword == 'changeme') {
    console.log(`${C.yellow}⚠  No ADMIN_PASSWORD set.${C.reset}`);
    console.log(`   Copy ${C.cyan}.env.example${C.reset} → ${C.cyan}.env${C.reset} and set a real password first.\n`);
    process.exit(1);
  }

  // 2. Authenticate
  const entered = await promptPassword();
  if (entered !== expectedPassword) {
    console.log(`\n${C.red}✗  Wrong password. Aborting.${C.reset}\n`);
    process.exit(1);
  }
  console.log(`\n${C.green}✓  Authenticated.${C.reset}`);

  const lanIp = getLanIp();
  const gameWsUrl = `ws://${lanIp}:${GAME_SERVER_PORT}`;
  const clientUrl = `http://${lanIp}:${CLIENT_PORT}`;

  // 3. Build the client (injects the LAN WS URL so browsers connect to the right place)
  console.log(`\n${C.grey}[1/3] Building client for LAN (target: ${gameWsUrl})…${C.reset}`);
  try {
    execSync(
      `npm run build -w client`,
      {
        cwd: ROOT,
        stdio: 'inherit',
        env: {
          ...process.env,
          // Vite exposes VITE_* vars to the client bundle
          VITE_SERVER_URL: gameWsUrl,
        },
      }
    );
  } catch {
    console.error(`${C.red}✗  Client build failed.${C.reset}`);
    process.exit(1);
  }

  // 4. Start game server (bind to 0.0.0.0)
  console.log(`\n${C.grey}[2/3] Starting game server on 0.0.0.0:${GAME_SERVER_PORT}…${C.reset}`);
  const serverProc = spawn(
    'node',
    ['--loader', 'ts-node/esm', 'src/index.ts'],
    {
      cwd: path.join(ROOT, 'server'),
      stdio: 'inherit',
      env: { ...process.env, PORT: String(GAME_SERVER_PORT), HOST: '0.0.0.0' },
    }
  );

  // Fallback: use the compiled JS if ts-node isn't available
  serverProc.on('error', () => {
    console.log(`${C.grey}ts-node not found, using compiled output…${C.reset}`);
    spawn('node', ['dist/index.js'], {
      cwd: path.join(ROOT, 'server'),
      stdio: 'inherit',
      env: { ...process.env, PORT: String(GAME_SERVER_PORT), HOST: '0.0.0.0' },
    });
  });

  // 5. Start Vite preview (serves the built client to all interfaces)
  console.log(`${C.grey}[3/3] Starting client preview on 0.0.0.0:${CLIENT_PORT}…${C.reset}`);
  const clientProc = spawn(
    'npx',
    ['vite', 'preview', '--host', '0.0.0.0', '--port', String(CLIENT_PORT)],
    {
      cwd: path.join(ROOT, 'client'),
      stdio: 'inherit',
      env: { ...process.env },
      shell: true,
    }
  );

  // Wait a moment for servers to bind
  await new Promise((r) => setTimeout(r, 1500));

  // 6. Print LAN info
  console.log('\n');
  banner(`🌐  Game is LIVE on your network`);
  console.log(`  ${C.bold}${C.green}Game Client${C.reset}   →  ${C.cyan}${clientUrl}${C.reset}`);
  console.log(`  ${C.bold}Game Server${C.reset}   →  ${C.cyan}${gameWsUrl}${C.reset}`);
  console.log(`\n  ${C.yellow}Share this URL with anyone on the same WiFi:${C.reset}`);
  printQr(clientUrl);
  console.log(`  ${C.grey}Press Ctrl+C to stop the servers.${C.reset}\n`);
  console.log(os.networkInterfaces());
  // 7. Graceful shutdown
  function shutdown() {
    console.log(`\n${C.yellow}Shutting down…${C.reset}`);
    serverProc.kill();
    clientProc.kill();
    process.exit(0);
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
})();
