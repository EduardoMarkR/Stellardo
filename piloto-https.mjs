import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { request } from 'node:http';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.STELLARDO_PILOT_PORT || 4186);
const emails = [...new Set((process.env.STELLARDO_PILOT_EMAILS ?? '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean))];
if (emails.length !== 2 || emails.some(email => !/^[a-z0-9.+-]+@gmail\.com$/.test(email))) {
  throw new Error('Defina STELLARDO_PILOT_EMAILS com os dois endereços Gmail autorizados, separados por vírgula.');
}
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Escolha uma porta local válida para o piloto.');
const tools = process.env.STELLARDO_CLOUDFLARED || join(project, '.stellardo-tools', 'cloudflared-2026.12.0.exe');
const help = spawnSync(tools, ['tunnel', '--help'], { encoding: 'utf8', windowsHide: true });
if (help.status !== 0 || !help.stdout?.includes('--allowed-mail') || !help.stdout.includes('--http-host-header')) {
  throw new Error('O piloto exige uma versão do cloudflared com proteção por e-mail e encaminhamento do Host.');
}

const backend = 'http://127.0.0.1:' + port;
const proxyHost = 'stellardo-' + randomBytes(16).toString('hex') + '.invalid';
const pilotFolder = join(project, '.stellardo-pilot');
mkdirSync(pilotFolder, { recursive: true });
const localEnv = { ...process.env, TUNNEL_TOKEN: '', TUNNEL_TOKEN_FILE: '' };
const flags = ['tunnel', '--no-autoupdate', '--url', backend, '--http-host-header', proxyHost];
if (help.stdout.includes('TUNNEL_ALLOWED_MAIL')) localEnv.TUNNEL_ALLOWED_MAIL = emails.join(',');
else for (const email of emails) flags.push('--allowed-mail', email);
const tunnel = spawn(tools, flags, { env: localEnv, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let app;
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  clearTimeout(deadline);
  app?.kill();
  tunnel.kill();
  process.exitCode = code;
}

const deadline = setTimeout(() => {
  console.error('A Cloudflare não informou um endereço a tempo. Confira a conexão e tente de novo.');
  stop(1);
}, 48_000);

function localStatus() {
  return new Promise(resolve => {
    const check = request(backend + '/api/session', {
      headers: { Host: proxyHost, 'X-Forwarded-Proto': 'https' },
      timeout: 1000
    }, response => {
      response.resume();
      resolve(response.statusCode);
    });
    check.on('error', () => resolve(0));
    check.on('timeout', () => check.destroy());
    check.end();
  });
}

async function startApp(origin) {
  clearTimeout(deadline);
  const env = {
    ...process.env,
    STELLARDO_PORT: String(port),
    STELLARDO_DATA_FILE: process.env.STELLARDO_PILOT_DATA_FILE ? resolve(project, process.env.STELLARDO_PILOT_DATA_FILE) : join(pilotFolder, 'contas.json'),
    STELLARDO_SESSION_COOKIE: 'stellardo_pilot_session',
    STELLARDO_PILOT_ORIGIN: origin,
    STELLARDO_PILOT_PROXY_HOST: proxyHost,
    STELLARDO_PILOT_EMAILS: emails.join(','),
    STELLARDO_PRIVATE_ORIGIN: '',
    STELLARDO_ACCESS_ISSUER: '',
    STELLARDO_ACCESS_AUDIENCE: '',
    STELLARDO_ACCESS_EMAILS: '',
    STELLARDO_TLS_CERT: '',
    STELLARDO_TLS_KEY: '',
    STELLARDO_CONNECT_ORIGIN: '',
    OPENAI_API_KEY: '',
    PLUGGY_CLIENT_ID: '',
    PLUGGY_CLIENT_SECRET: ''
  };
  app = spawn(process.execPath, ['server.mjs'], { cwd: project, env, stdio: 'inherit', windowsHide: true });
  app.on('error', () => stop(1));
  app.on('exit', () => stop(1));
  for (let attempt = 0; attempt < 25 && !stopping; attempt++) {
    if (await localStatus() === 200) {
      console.log('Piloto HTTPS disponível em ' + origin + '/');
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  if (!stopping) console.error('A origem local do piloto não respondeu.');
  stop(1);
}

function watch(stream) {
  let incomplete = '';
  stream.setEncoding('utf8');
  stream.on('data', chunk => {
    const lines = (incomplete + chunk).split(/\r?\n/);
    incomplete = lines.pop().slice(-2000);
    for (const line of lines) {
      const url = /https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/.exec(line)?.[0];
      if (url && !app && !stopping) void startApp(url);
      if (/failed to request quick tunnel|unknown flag|flag provided but not defined|email.*not supported/i.test(line)) {
        console.error('A Cloudflare não conseguiu criar o túnel protegido.');
        stop(1);
      }
    }
  });
}

watch(tunnel.stdout);
watch(tunnel.stderr);
tunnel.on('error', () => {
  console.error('Não foi possível iniciar o conector Cloudflare do piloto.');
  stop(1);
});
tunnel.on('exit', () => {
  if (!stopping) console.error('O conector Cloudflare do piloto foi encerrado.');
  stop(1);
});
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
