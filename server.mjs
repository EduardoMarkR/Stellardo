import { createServer } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { createRoom, joinRoom, playRoom, readRoom } from './game-rooms.mjs';
import { accessCouple, accessWallet, asCouple, authContext, authenticate, cookie, getSession, logout } from './accounts.mjs';
import { financeCoachRequest, financeRequest, getConnectOrigin } from './financial-connections.mjs';
import { pilotAccess, privateAccess } from './private-access.mjs';
import { relationshipRequest } from './relationship-chat.mjs';
import { updateTasks } from './household-tasks.mjs';
import { liveRecords } from './live-records.mjs';

const port = Number(process.env.STELLARDO_PORT || 4173);
const lan = process.argv.find(argument => argument.startsWith('--lan='))?.slice('--lan='.length);
const certPath = process.env.STELLARDO_TLS_CERT;
const keyPath = process.env.STELLARDO_TLS_KEY;
if (Boolean(certPath) !== Boolean(keyPath)) throw new Error('Configure o certificado e a chave HTTPS juntos.');
const tls = certPath ? { cert: await readFile(certPath), key: await readFile(keyPath) } : null;
const provePilotAccess = pilotAccess();
const proveCloudflareAccess = privateAccess();
if (provePilotAccess && proveCloudflareAccess) throw new Error('Escolha o piloto ou a instalação com domínio próprio.');
const provePrivateAccess = provePilotAccess ?? proveCloudflareAccess;
if (provePrivateAccess && (lan || tls)) {
  throw new Error('No modo Cloudflare Access, o servidor deve ficar em HTTP apenas no endereço 127.0.0.1.');
}
const addresses = Object.values(networkInterfaces()).flat().filter(address => address.family === 'IPv4' && !address.internal);
if (lan && !addresses.some(address => address.address === lan)) {
  throw new Error('O endereço LAN precisa pertencer a uma interface de rede deste computador.');
}

const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/multiplayer.js', ['multiplayer.js', 'text/javascript; charset=utf-8']],
  ['/cloud-config.js', ['cloud-config.js', 'text/javascript; charset=utf-8']],
  ['/cloud-client.js', ['cloud-client.js', 'text/javascript; charset=utf-8']],
  ['/relationship.js', ['relationship.js', 'text/javascript; charset=utf-8']],
  ['/finance-coach.js', ['finance-coach.js', 'text/javascript; charset=utf-8']],
  ['/household-tasks.mjs', ['household-tasks.mjs', 'text/javascript; charset=utf-8']],
  ['/chores.js', ['chores.js', 'text/javascript; charset=utf-8']],
  ['/recipes.mjs', ['recipes.mjs', 'text/javascript; charset=utf-8']],
  ['/cooking.js', ['cooking.js', 'text/javascript; charset=utf-8']],
  ['/fit-menu.mjs', ['fit-menu.mjs', 'text/javascript; charset=utf-8']],
  ['/fit.js', ['fit.js', 'text/javascript; charset=utf-8']],
  ['/wallet.js', ['wallet.js', 'text/javascript; charset=utf-8']],
  ['/wallet-data.mjs', ['wallet-data.mjs', 'text/javascript; charset=utf-8']],
  ['/statement.mjs', ['statement.mjs', 'text/javascript; charset=utf-8']],
  ['/wallet-tools.mjs', ['wallet-tools.mjs', 'text/javascript; charset=utf-8']],
  ['/wallet.css', ['wallet.css', 'text/css; charset=utf-8']],
  ['/assets/marca-coracao.png', ['assets/marca-coracao.png', 'image/png']],
  ['/assets/marca-nome.png', ['assets/marca-nome.png', 'image/png']]
]);

function send(response, status, body, type = 'application/json; charset=utf-8', referrer = 'no-referrer') {
  response.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': referrer
  });
  response.end(body);
}

function json(response, status, value) {
  return send(response, status, JSON.stringify(value));
}

async function readBody(request, maximum = 4096) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maximum) throw Object.assign(new Error('Solicitação muito grande.'), { status: 413 });
    chunks.push(chunk);
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Solicitação inválida.'), { status: 400 });
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw Object.assign(new Error('Solicitação inválida.'), { status: 400 });
  }
  return data;
}

async function handleAccount(request, response, path, origin, access) {
  let token = authContext(request, access);
  const session = access ? await getSession(token) : null;
  if (session?.user && ((access.email && session.user.email !== access.email)
    || (access.allowedEmails && !access.allowedEmails.includes(session.user.email)))) token = undefined;
  const secure = Boolean(access || request.socket.encrypted);
  const method = request.method;
  const expected = request.headers['x-stellardo-account'];
  if (path === '/api/session' && method === 'GET') return json(response, 200, await getSession(token));
  if ((path === '/api/login' || path === '/api/signup') && method === 'POST') {
    const result = await authenticate(await readBody(request), path === '/api/signup', request, access);
    response.setHeader('Set-Cookie', cookie(result.token, secure));
    return json(response, 200, { user: result.user });
  }
  if (path === '/api/logout' && method === 'POST') {
    await logout(token, expected);
    response.setHeader('Set-Cookie', cookie(null, secure));
    return json(response, 200, { user: null });
  }
  if (path === '/api/wallet' && method === 'GET') return json(response, 200, await accessWallet(token, undefined, expected));
  if (path === '/api/wallet' && method === 'POST') return json(response, 200, await accessWallet(token, await readBody(request, 256_000), expected));
  if (path === '/api/couple' && method === 'GET') return json(response, 200, await accessCouple(token, expected));
  if (path === '/api/couple' && method === 'POST') return json(response, 200, await accessCouple(token, expected, await readBody(request)));
  if (path === '/api/records' && ['GET', 'POST'].includes(method)) {
    const input = method === 'POST' ? await readBody(request, 256_000) : null;
    return json(response, 200, await asCouple(token, expected, (pair, user, members) => liveRecords(pair, user, members, input), Boolean(input)));
  }
  if (path === '/api/chores' && ['GET', 'POST'].includes(method)) {
    const action = method === 'POST' ? await readBody(request) : null;
    const result = await asCouple(token, expected, (pair, user, members) => {
      if (action && (!pair || pair.id !== action.pairId)) {
        throw Object.assign(new Error('O vínculo mudou. Reabra a lista de afazeres.'), { status: 409 });
      }
      if (!pair) return { linked: false };
      if (action) pair.tasks = updateTasks(pair.tasks ?? [], pair.members, user.id, action);
      return { linked: true, pairId: pair.id, viewer: user.id, members: members.map(({ id, name }) => ({ id, name })), tasks: pair.tasks ?? [] };
    }, Boolean(action));
    return json(response, 200, result);
  }
  if (path === '/api/relationship' && ['GET', 'POST'].includes(method)) {
    return json(response, 200, await relationshipRequest(token, expected, method === 'POST' ? await readBody(request, 24_000) : null, !provePilotAccess));
  }
  if (path === '/api/finance/coach' && method === 'POST') {
    return json(response, 200, await financeCoachRequest(token, expected, await readBody(request, 40_000), !provePilotAccess));
  }
  const finance = /^\/api\/finance\/(status|analysis|connect|attach|disconnect|accounts|transactions)$/.exec(path)?.[1];
  if (finance && (finance === 'status' ? method === 'GET' : method === 'POST')) {
    if (provePilotAccess) return finance === 'status'
      ? json(response, 200, { bank: false, ai: false, connectOrigin: null, sandbox: true, connections: [] })
      : json(response, 503, { error: 'As integrações ficam disponíveis na instalação definitiva.' });
    return json(response, 200, await financeRequest(token, expected, finance, method === 'POST' ? await readBody(request) : {}, origin));
  }
  return json(response, 404, { error: 'Página não encontrada.' });
}

async function handle(request, response) {
  try {
    const path = new URL(request.url, 'http://localhost').pathname;
    const access = provePrivateAccess ? await provePrivateAccess(request) : null;
    const scheme = request.socket.encrypted ? 'https://' : 'http://';
    const origin = access?.origin ?? scheme + request.headers.host;
    if (access) response.setHeader('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'self'");
    if (origin === getConnectOrigin()) {
      const popup = path === '/bank-connect.html';
      if (request.method !== 'GET' || (!popup && path !== '/bank-connect.js')) return json(response, 404, { error: 'Página não encontrada.' });
      const filename = popup ? 'bank-connect.html' : 'bank-connect.js';
      response.setHeader('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'none'");
      return send(response, 200, await readFile(new URL(filename, import.meta.url)), popup ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8', 'strict-origin-when-cross-origin');
    }
    if (!path.startsWith('/api/')) {
      const file = files.get(path);
      if (request.method !== 'GET' || !file) return json(response, 404, { error: 'Página não encontrada.' });
      const [filename, type] = file;
      return send(response, 200, await readFile(new URL(filename, import.meta.url)), type);
    }
    if (request.headers.origin && request.headers.origin !== origin) {
      return json(response, 403, { error: 'Abra a sala pelo endereço do Stellardo.' });
    }
    if (!path.startsWith('/api/games/')) return await handleAccount(request, response, path, origin, access);
    if (path === '/api/games/rooms' && request.method === 'POST') {
      return json(response, 201, createRoom(await readBody(request)));
    }
    const route = /^\/api\/games\/rooms\/([A-Z2-9]{8})(?:\/(join|play))?$/.exec(path);
    const code = route?.[1];
    const action = route?.[2];
    const token = request.headers.authorization?.match(/^Bearer ([\w-]+)$/)?.[1];
    if (code && !action && request.method === 'GET') return json(response, 200, readRoom(code, token));
    if (code && action === 'join' && request.method === 'POST') return json(response, 200, joinRoom(code));
    if (code && action === 'play' && request.method === 'POST') return json(response, 200, playRoom(code, token, await readBody(request)));
    return json(response, 404, { error: 'Sala ou ação não encontrada.' });
  } catch (error) {
    if (!error.status) console.error(error);
    return json(response, error.status || 500, { error: error.status ? error.message : 'Não foi possível concluir a ação.' });
  }
}

for (const host of ['127.0.0.1', ...(lan ? [lan] : [])]) {
  const server = tls ? createSecureServer(tls, handle) : createServer(handle);
  server.requestTimeout = 10_000;
  server.listen(port, host, () => console.log(provePrivateAccess
    ? 'Origem privada Stellardo ouvindo em 127.0.0.1:' + port
    : 'Stellardo em ' + (tls ? 'https://' : 'http://') + host + ':' + port + '/'));
}
