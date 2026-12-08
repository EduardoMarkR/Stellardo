import { createHash } from 'node:crypto';
import { accessCouple, accessWallet, asAccount, asCouple, authenticate, cloudAccountInfo, configureAccountStore, ensureAuthProfile, getSession, logout } from './accounts.mjs';
import { createRoom, joinRoom, playRoom, readRoom } from './game-rooms.mjs';
import { financeCoachRequest, financeRequest, openAIReady } from './financial-connections.mjs';
import { relationshipRequest } from './relationship-chat.mjs';
import { updateTasks } from './household-tasks.mjs';
import { liveRecords } from './live-records.mjs';
import { readCoupleActivity, recordCoupleActivity, updateCoupleDevice } from './couple-activity.mjs';

export const appOrigin = 'https://appassets.androidplatform.net';
const failure = (status, message) => Object.assign(new Error(message), { status });
const digest = data => createHash('sha256').update(data).digest('hex');
const bearer = (value, length) => {
  const token = value?.match(/^Bearer ([\w-]+)$/)?.[1];
  return token?.length === length ? token : undefined;
};

async function readInput(request, maximum = 256_000) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw failure(415, 'Use uma solicitação JSON.');
  const reader = request.body?.getReader();
  if (!reader) throw failure(400, 'Solicitação incompleta.');
  const decoder = new TextDecoder();
  let result = '';
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maximum) {
      await reader.cancel();
      throw failure(413, 'Solicitação muito grande.');
    }
    result += decoder.decode(value, { stream: true });
  }
  try {
    const value = JSON.parse(result + decoder.decode());
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch { /* Report malformed JSON like other invalid input. */ }
  throw failure(400, 'Solicitação inválida.');
}

function validInitialState(snapshot) {
  if (!Array.isArray(snapshot.users) || snapshot.users.length > 2 || snapshot.sessions?.length !== 0) return false;
  const emails = snapshot.cloud?.allowedEmails;
  if (!Array.isArray(emails) || new Set(emails).size !== 2 || emails.length !== 2
    || !emails.every(email => typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return false;
  const setup = snapshot.cloud.ownerSetup;
  if (setup && (snapshot.users.length !== 0 || !emails.includes(setup.email) || !/^[a-f0-9]{64}$/.test(setup.hash)
    || !Number.isSafeInteger(setup.expires) || setup.expires <= Date.now() || setup.expires > Date.now() + 8 * 86_400_000)) return false;
  const ids = new Set(snapshot.users.map(user => user?.id));
  return ids.size === snapshot.users.length && new Set(snapshot.users.map(user => user?.email)).size === snapshot.users.length
    && snapshot.users.every(user => user && typeof user.name === 'string' && typeof user.id === 'string' && emails.includes(user.email)
      && /^[a-f0-9]{32}$/.test(user.salt) && /^[a-f0-9]{128}$/.test(user.passwordHash) && Array.isArray(user.wallet?.entries))
    && (!snapshot.couples || (Array.isArray(snapshot.couples) && snapshot.couples.every(pair => pair?.members?.length === 2 && pair.members.every(id => ids.has(id)))));
}

export function createCloudHandler(store, verifyAuth, ai, { publicSignup = false, sendCouplePush } = {}) {
  configureAccountStore(store);

  async function restrict(key, maximum) {
    if (!await store.limit(digest(key), maximum)) throw failure(429, 'Muitas tentativas. Aguarde alguns minutos.');
  }

  return async request => {
    const caller = request.headers.get('origin');
    const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
    if (caller === appOrigin) Object.assign(headers, { 'Access-Control-Allow-Origin': caller,
      'Access-Control-Allow-Headers': 'Authorization, Apikey, Content-Type, X-Stellardo-Authorization, X-Stellardo-Account, X-Stellardo-Session, X-Stellardo-Supabase',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '300' });
    const json = (value, status = 200) => Response.json(value, { status, headers });
    if (caller && caller !== appOrigin) return json({ error: 'Abra pelo app Stellardo.' }, 403);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

    try {
      const path = new URL(request.url).pathname.replace(/^\/functions\/v1\/stellardo(?=\/|$)|^\/stellardo(?=\/|$)/, '');
      const signed = request.headers.get('x-stellardo-authorization');
      const legacyToken = bearer(signed, 43);
      const expected = request.headers.get('x-stellardo-account');
      const method = request.method;
      if (path === '/health' && method === 'GET') return json({ ok: true, service: 'stellardo' });
      if (path === '/bootstrap' && method === 'POST') {
        const secret = signed?.match(/^Bootstrap ([a-f0-9]{64})$/)?.[1];
        if (caller || !secret) throw failure(403, 'Inicialização indisponível.');
        const payload = await readInput(request, 1_500_000);
        if (!validInitialState(payload)) throw failure(400, 'A base de origem contém cadastros incompatíveis.');
        if (!await store.bootstrap(digest(secret), payload)) throw failure(403, 'Inicialização indisponível.');
        return json({ imported: payload.users.length });
      }
      if (['/api/login', '/api/signup'].includes(path) && method === 'POST') {
        const body = await readInput(request, 4096);
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const { allowedEmails } = await cloudAccountInfo();
        if (!allowedEmails.includes(email)) throw failure(401, 'E-mail ou senha incorretos.');
        await restrict('login:' + email, 20);
        const adapter = { headers: { cookie: legacyToken ? 'stellardo_session=' + legacyToken : '' }, socket: { remoteAddress: email } };
        const result = await authenticate(body, path === '/api/signup', adapter, { email, allowedEmails, cloud: true });
        return json(result);
      }
      const authHeader = request.headers.get('x-stellardo-supabase');
      let identity;
      if (authHeader) {
        const jwt = authHeader.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1];
        if (!jwt || jwt.length > 10000) throw failure(401, 'Sessão inválida.');
        if (!verifyAuth) throw failure(503, 'O login novo ainda não está disponível.');
        identity = await verifyAuth(jwt);
        if (!identity) throw failure(401, 'Sessão inválida ou e-mail ainda não confirmado.');
      }
      const token = identity ?? legacyToken;
      if (path === '/api/auth/profile' && method === 'POST') {
        if (!identity) throw failure(401, 'Entre na sua conta para continuar.');
        const input = await readInput(request, 4096);
        await restrict('auth-profile:' + identity.authId, 20);
        return json(await ensureAuthProfile(identity, input, publicSignup));
      }
      if (path === '/api/session' && method === 'GET') return json(await getSession(token));
      if (path === '/api/logout' && method === 'POST') {
        if (!identity) await logout(token, expected);
        return json({ user: null });
      }

      const game = /^\/api\/games\/rooms(?:\/([A-Z2-9]{8})(?:\/(join|play))?)?$/.exec(path);
      if (game) {
        const { user } = await getSession(identity ?? bearer(request.headers.get('x-stellardo-session'), 43));
        if (!user) throw failure(401, 'Entre no Stellardo para abrir o jogo.');
        const [, code, action] = game;
        if ((!code && method !== 'POST') || (code && method !== (action ? 'POST' : 'GET'))) throw failure(405, 'Ação de jogo inválida.');
        if (method === 'POST') await restrict('game:' + user.id, 120);
        const data = method === 'POST' ? await readInput(request, 4096) : null;
        const result = await store.transaction('games', record => {
          const rooms = new Map(Object.entries(record));
          const roomToken = bearer(signed, 32);
          const state = !code ? createRoom(data, rooms, user) : action === 'join' ? joinRoom(code, rooms, user)
            : action === 'play' ? playRoom(code, roomToken, data, rooms, user) : readRoom(code, roomToken, rooms, user);
          if (method === 'POST') {
            for (const key of Object.keys(record)) if (!rooms.has(key)) delete record[key];
            Object.assign(record, Object.fromEntries(rooms));
          }
          return state;
        }, method === 'POST');
        return json(result, code ? 200 : 201);
      }

      if (!token) throw failure(401, 'Entre na sua conta para continuar.');
      if (method !== 'GET' && method !== 'POST') throw failure(405, 'Método inválido.');
      const body = method === 'POST' ? await readInput(request) : undefined;
      if (path === '/api/wallet') return json(await accessWallet(token, body, expected));
      if (path === '/api/couple') {
        if (['invite', 'accept'].includes(body?.type)) {
          const { user } = await getSession(token);
          if (!user) throw failure(401, 'Entre na sua conta para continuar.');
          await restrict('invite:' + user.id, 20);
        }
        return json(await accessCouple(token, expected, body));
      }
      if (path === '/api/records') {
        const { result, devices } = await asCouple(token, expected, (pair, user, members) => {
          const previous = body && pair?.records?.[body.kind]?.value;
          const result = liveRecords(pair, user, members, body);
          const recipient = body && recordCoupleActivity(pair, user, body.kind, previous ?? [], body.value);
          return { result, devices: recipient ? members.find(member => member.id === recipient)?.couplePushTokens : undefined };
        }, Boolean(body));
        if (devices?.length && sendCouplePush) await sendCouplePush(devices);
        return json(result);
      }
      if (path === '/api/notifications') return json(await asCouple(token, expected,
        (pair, user) => readCoupleActivity(pair, user, body), Boolean(body)));
      if (path === '/api/notifications/device' && body) return json(await asAccount(token, expected,
        (user, database) => updateCoupleDevice(user, database, body), true));
      if (path === '/api/chores') return json(await asCouple(token, expected, (pair, user, members) => {
        if (body && (!pair || pair.id !== body.pairId)) throw failure(409, 'O vínculo mudou. Reabra a lista de afazeres.');
        if (!pair) return { linked: false };
        if (body) pair.tasks = updateTasks(pair.tasks ?? [], pair.members, user.id, body);
        return { linked: true, pairId: pair.id, viewer: user.id, members: members.map(({ id, name }) => ({ id, name })), tasks: pair.tasks ?? [] };
      }, Boolean(body)));
      if (path === '/api/relationship') return json(await relationshipRequest(token, expected, body ?? null, true, ai?.relationship));
      if (path === '/api/finance/coach' && body) return json(await financeCoachRequest(token, expected, body, true, ai?.coach));
      if (path === '/api/finance/analysis' && body) return json(await financeRequest(token, expected, 'analysis', body, appOrigin));
      if (path === '/api/finance/status' && method === 'GET') {
        const result = await financeRequest(token, expected, 'status', {}, appOrigin);
        return json({ ...result, ai: openAIReady(), bank: false, connectOrigin: null, connections: [] });
      }
      throw failure(404, 'Página não encontrada.');
    } catch (error) {
      if (!error.status) console.error('Stellardo cloud:', error.name);
      return json({ error: error.status ? error.message : 'Não foi possível concluir a solicitação.',
        ...(error.code === 'previous_password_required' ? { code: error.code } : {}) }, error.status || 500);
    }
  };
}
