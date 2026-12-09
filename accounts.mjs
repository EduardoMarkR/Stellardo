import { Buffer } from 'node:buffer';
import { createHash, randomBytes, randomInt, randomUUID, scrypt as derive, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { promisify } from 'node:util';
import { applyWalletAction, dateValue, emptyWallet, householdTotals } from './wallet-data.mjs';

const scrypt = promisify(derive);
const filename = resolve(process.env.STELLARDO_DATA_FILE ?? '.stellardo-data/contas.json');
const cookieName = process.env.STELLARDO_SESSION_COOKIE ?? 'stellardo_session';
if (!/^[A-Za-z0-9_]+$/.test(cookieName)) throw new Error('Nome de cookie de sessão inválido.');
const lifetime = 7 * 24 * 60 * 60 * 1000;
const failure = (status, message) => Object.assign(new Error(message), { status });
const hashToken = token => createHash('sha256').update(token).digest('hex');
const attempts = new Map();
let queue = Promise.resolve();
let remote;

export function configureAccountStore(store) {
  remote = store;
}

async function readDatabase() {
  try {
    return JSON.parse(await readFile(filename, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return { users: [], sessions: [] };
  }
}

function transaction(update, write = false) {
  if (remote) return remote.transaction('accounts', update, write);
  const operation = queue.then(async () => {
    const database = await readDatabase();
    const result = await update(database);
    if (write) {
      await mkdir(dirname(filename), { recursive: true });
      const temporary = filename + '.' + randomUUID() + '.tmp';
      await writeFile(temporary, JSON.stringify(database), { encoding: 'utf8', mode: 0o600 });
      await rename(temporary, filename);
    }
    return result;
  });
  queue = operation.catch(() => {});
  return operation;
}

function accountInfo(input, signup) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';
  if (signup && (!name || name.length > 50)) throw failure(400, 'Informe seu nome.');
  if (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw failure(400, 'Informe um e-mail válido.');
  if (password.length < 8 || password.length > 120) throw failure(400, 'Use uma senha de 8 a 120 caracteres.');
  return { name, email, password };
}

function checkAttempts(key) {
  const now = Date.now();
  for (const [id, item] of attempts) if (item.until <= now) attempts.delete(id);
  const entry = attempts.get(key) ?? { count: 0, until: now + 5 * 60 * 1000 };
  if (entry.count >= 20) throw failure(429, 'Muitas tentativas. Aguarde alguns minutos.');
  entry.count++;
  attempts.set(key, entry);
}

const publicUser = user => ({ id: user.id, name: user.name, email: user.email });

function sessionUser(database, token) {
  if (!token) return null;
  if (typeof token === 'object') {
    return database.users.find(user => user.authId === token.authId && user.email === token.email) ?? null;
  }
  const hash = hashToken(token);
  const session = database.sessions.find(item => item.hash === hash && item.expires > Date.now());
  return session ? database.users.find(user => user.id === session.user) : null;
}

export function requestToken(request) {
  const prefix = cookieName + '=';
  const value = request.headers.cookie?.split(';').map(field => field.trim()).find(field => field.startsWith(prefix))?.slice(prefix.length);
  return value && /^[\w-]{43}$/.test(value) ? value : undefined;
}

export function cookie(token, secure = false) {
  return cookieName + '=' + (token ?? '') + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + (token ? lifetime / 1000 : 0) + (secure ? '; Secure' : '');
}

export function authContext(request, access) {
  if (access) return requestToken(request);
  if (request.socket.localAddress !== '127.0.0.1' && !request.socket.encrypted) {
    throw failure(403, 'Nesta prévia, as contas pessoais abrem neste computador. Use a demonstração pela rede local.');
  }
  if (!request.socket.encrypted && !/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(request.headers.host ?? '')) {
    throw failure(403, 'Abra a conta pelo endereço local do Stellardo.');
  }
  return requestToken(request);
}

export function authenticate(input, signup, request, access) {
  const existingToken = authContext(request, access);
  const { name, email, password } = accountInfo(input, signup);
  if ((access?.email && access.email !== email) || (access?.allowedEmails && !access.allowedEmails.includes(email))) {
    throw failure(403, 'Use um e-mail autorizado no endereço privado.');
  }
  checkAttempts(access?.email ?? request.socket.remoteAddress);
  return transaction(async database => {
    let user = database.users.find(account => account.email === email);
    if (signup) {
      if (access?.cloud) {
        const code = typeof input.invite === 'string' ? input.invite.toUpperCase().trim().replaceAll('-', '') : '';
        const inviter = /^[A-Z2-9]{8}$/.test(code) && database.invites?.find(invite => invite.hash === hashToken(code) && invite.expires > Date.now());
        const ownerSetup = database.cloud?.ownerSetup;
        const firstAccess = database.users.length === 0 && ownerSetup?.email === email && ownerSetup.expires > Date.now()
          && /^[A-F0-9]{20}$/.test(code) && ownerSetup.hash === hashToken(code);
        if ((!firstAccess && !inviter) || !database.cloud?.allowedEmails?.includes(email)) throw failure(403, 'Informe seu e-mail autorizado e um código ativo do Stellardo.');
        if (firstAccess) delete database.cloud.ownerSetup;
      }
      if (user) throw failure(409, 'Já existe uma conta com este e-mail. Abra a tela Entrar.');
      const salt = randomBytes(16).toString('hex');
      const passwordHash = (await scrypt(password, salt, 64)).toString('hex');
      user = { id: randomUUID(), name, email, salt, passwordHash, wallet: emptyWallet() };
      database.users.push(user);
    } else {
      const actual = await scrypt(password, user?.salt ?? 'stellardo-login-placeholder', 64);
      const expected = user?.passwordHash ? Buffer.from(user.passwordHash, 'hex') : Buffer.alloc(64);
      const valid = timingSafeEqual(actual, expected);
      if (!user || !valid) throw failure(401, 'E-mail ou senha incorretos.');
    }
    const token = randomBytes(32).toString('base64url');
    const previous = existingToken && (!access?.email || sessionUser(database, existingToken)?.id === user.id) ? hashToken(existingToken) : '';
    database.sessions = database.sessions.filter(item => item.expires > Date.now() && item.hash !== previous);
    database.sessions.push({ user: user.id, hash: hashToken(token), expires: Date.now() + lifetime });
    return { token, user: publicUser(user) };
  }, true);
}

export function ensureAuthProfile(identity, input, publicSignup = false) {
  return transaction(async database => {
    const { authId, email, displayName } = identity;
    if (!publicSignup && !database.cloud?.allowedEmails?.includes(email)) {
      throw failure(403, 'Este e-mail não tem acesso ao Stellardo.');
    }
    const bound = database.users.find(user => user.authId === authId);
    if (bound && bound.email !== email) throw failure(409, 'O e-mail da conta Stellardo mudou.');
    if (bound) return { user: publicUser(bound) };
    const existing = database.users.find(user => user.email === email);
    if (existing) {
      if (existing.authId) throw failure(409, 'Esta conta já está associada a outro login.');
      const password = input?.password;
      if (typeof password !== 'string' || password.length < 8 || password.length > 120) {
        throw Object.assign(failure(409, 'Informe a senha que você usava no Stellardo para manter seus registros.'), { code: 'previous_password_required' });
      }
      const actual = await scrypt(password, existing.salt, 64);
      if (!timingSafeEqual(actual, Buffer.from(existing.passwordHash, 'hex'))) {
        throw Object.assign(failure(403, 'A senha anterior está incorreta.'), { code: 'previous_password_required' });
      }
      existing.authId = authId;
      return { user: publicUser(existing) };
    }
    const name = typeof displayName === 'string' ? displayName.trim().slice(0, 60) : '';
    if (name.length < 2) throw failure(400, 'Informe o nome no cadastro.');
    const created = { id: randomUUID(), authId, name, email, wallet: emptyWallet() };
    database.users.push(created);
    if (database.cloud?.ownerSetup?.email === email) delete database.cloud.ownerSetup;
    return { user: publicUser(created) };
  }, true);
}

export function getSession(token) {
  return transaction(database => {
    const user = sessionUser(database, token);
    return { user: user ? publicUser(user) : null };
  });
}

export function cloudAccountInfo() {
  return transaction(database => ({ allowedEmails: database.cloud?.allowedEmails ?? [] }));
}

function checkOwner(user, expected) {
  if (expected && user?.id !== expected) throw failure(409, 'A conta ativa mudou. Reabra sua carteira.');
}

export function logout(token, expected) {
  if (!token) return Promise.resolve();
  return transaction(database => {
    checkOwner(sessionUser(database, token), expected);
    database.sessions = database.sessions.filter(item => item.hash !== hashToken(token));
  }, true);
}

export function accessWallet(token, action, expected) {
  return asAccount(token, expected, user => {
    if (action) user.wallet = applyWalletAction(user.wallet, action, randomUUID());
    return user.wallet;
  }, Boolean(action));
}

export function asAccount(token, expected, update, write = false) {
  return transaction(database => {
    const user = sessionUser(database, token);
    if (!user) throw failure(401, 'Entre na sua conta para continuar.');
    checkOwner(user, expected);
    return update(user, database);
  }, write);
}

const pairFor = (database, user) => database.couples?.find(pair => pair.members.includes(user.id));

export function asCouple(token, expected, update, write = false) {
  return asAccount(token, expected, (user, database) => {
    const pair = pairFor(database, user);
    return update(pair, user, database.users.filter(account => pair?.members.includes(account.id)));
  }, write);
}
const inviteLetters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const emptyHousehold = () => ({ expenses: [], transfers: [], fixed: [] });

function updateHousehold(pair, action) {
  const household = pair.household ??= emptyHousehold();
  const month = typeof action.month === 'string' && /^20\d{2}-(0[1-9]|1[0-2])$/.test(action.month) && action.month;
  const validAmount = Number.isSafeInteger(action.amount) && action.amount > 0 && action.amount <= 99_999_999;
  if (action.type === 'fixed-status') {
    const item = household.fixed?.find(entry => entry.id === action.id);
    if (!item || item.version !== action.version || typeof action.active !== 'boolean') throw failure(409, 'Confira a despesa fixa atualizada.');
    item.active = action.active;
    item.version++;
    return;
  }
  if (!month || !validAmount || !['eduardo', 'stella'].includes(action.payer)) throw failure(400, 'Confira o mês, o valor e quem pagou.');
  const { requestId } = action;
  if (requestId !== undefined && (typeof requestId !== 'string' || !/^[0-9a-f-]{36}$/i.test(requestId))) {
    throw failure(400, 'Não foi possível identificar o lançamento.');
  }
  if (action.type === 'expense' || action.type === 'fixed') {
    const description = typeof action.description === 'string' ? action.description.trim() : '';
    if (!description || description.length > 60 || !Number.isInteger(action.share) || action.share < 0 || action.share > 100) {
      throw failure(400, 'Confira a descrição e a divisão da despesa.');
    }
    const expense = { id: randomUUID(), month, description, amount: action.amount, payer: action.payer, share: action.share, version: 1 };
    if (action.type === 'fixed') {
      if (!Number.isInteger(action.dueDay) || action.dueDay < 1 || action.dueDay > 31) throw failure(400, 'Informe um dia de vencimento de 1 a 31.');
      const fixed = household.fixed ??= [];
      if (!action.id && requestId && fixed.some(item => item.id === requestId)) return;
      if (!action.id && requestId) expense.id = requestId;
      const index = fixed.findIndex(item => item.id === action.id);
      if (action.id && (index < 0 || fixed[index].version !== action.version)) throw failure(409, 'Esta despesa fixa mudou. Reabra o formulário.');
      if (!action.id && fixed.length >= 120) throw failure(409, 'A lista chegou ao limite de despesas fixas.');
      const item = { ...expense, dueDay: action.dueDay, active: true };
      delete item.month;
      if (index < 0) fixed.push(item);
      else fixed[index] = { ...item, id: action.id, version: fixed[index].version + 1, active: fixed[index].active };
      return;
    }
    if (action.dueDate != null) expense.dueDate = dateValue(action.dueDate);
    if (!action.id && requestId && household.expenses.some(item => item.id === requestId)) return;
    if (!action.id && requestId) expense.id = requestId;
    if (!action.id && action.fixedId) {
      if (!household.fixed?.some(item => item.id === action.fixedId && item.active)) throw failure(409, 'A despesa fixa deixou de estar ativa.');
      if (household.expenses.some(item => item.month === month && item.fixedId === action.fixedId)) throw failure(409, 'Esta despesa fixa já foi registrada neste mês.');
      expense.fixedId = action.fixedId;
    }
    if (action.id) {
      const index = household.expenses.findIndex(item => item.id === action.id && item.month === month);
      if (index < 0 || household.expenses[index].version !== action.version) throw failure(409, 'Esta despesa foi alterada. Abra o registro novamente.');
      const previous = household.expenses[index];
      if (action.dueDate === undefined && previous.dueDate) expense.dueDate = previous.dueDate;
      household.expenses[index] = { ...expense, id: action.id, fixedId: previous.fixedId, version: action.version + 1 };
    } else {
      household.expenses.unshift(expense);
    }
    return;
  }
  if (requestId && household.transfers.some(item => item.id === requestId)) return;
  const { outstanding } = householdTotals(household.expenses.filter(item => item.month === month),
    household.transfers.filter(item => item.month === month));
  if ((outstanding > 0 ? action.payer !== 'stella' : action.payer !== 'eduardo') || action.amount > Math.abs(outstanding)) {
    throw failure(409, 'O saldo de repasse mudou. Confira os valores atualizados.');
  }
  household.transfers.push({ ...(requestId && { id: requestId }), month, payer: action.payer, amount: action.amount });
}

function coupleView(database, user) {
  const pair = pairFor(database, user);
  const partner = pair && database.users.find(candidate => candidate.id === pair.members.find(id => id !== user.id));
  const activeInvite = database.invites?.find(invite => invite.owner === user.id && invite.expires > Date.now());
  if (!partner) return { partner: null, inviteExpires: activeInvite?.expires ?? null, shared: [], own: [] };
  const select = (owner, id) => {
    const entry = owner.wallet.entries.find(value => value.id === id);
    return entry && { id: entry.id, name: entry.name, date: entry.date, amount: entry.amount, type: entry.type, category: entry.category, owner: owner.name };
  };
  const shared = pair.shared.map(reference => select(reference.owner === user.id ? user : partner, reference.id)).filter(Boolean);
  const names = pair.members.map(id => id === user.id ? user.name : partner.name);
  return { pairId: pair.id, partner: { name: partner.name }, inviteExpires: null, shared, own: pair.shared.filter(item => item.owner === user.id).map(item => item.id),
    household: pair.household ?? emptyHousehold(), names, viewer: pair.members[0] === user.id ? 'eduardo' : 'stella' };
}

export function accessCouple(token, expected, action) {
  return asAccount(token, expected, (user, database) => {
    let code;
    if (!action) return coupleView(database, user);
    database.couples ??= [];
    database.invites = (database.invites ?? []).filter(invite => invite.expires > Date.now());
    const pair = pairFor(database, user);
    if (action.type === 'invite') {
      if (pair) throw failure(409, 'Sua conta já está vinculada.');
      checkAttempts('invite:' + user.id);
      do {
        code = Array.from({ length: 8 }, () => inviteLetters[randomInt(inviteLetters.length)]).join('');
      } while (database.invites.some(invite => invite.hash === hashToken(code)));
      database.invites = database.invites.filter(invite => invite.owner !== user.id);
      database.invites.push({ owner: user.id, hash: hashToken(code), expires: Date.now() + 24 * 60 * 60 * 1000 });
    } else if (action.type === 'accept') {
      checkAttempts('redeem:' + user.id);
      const entry = typeof action.code === 'string' ? action.code.toUpperCase().trim().replaceAll('-', '') : '';
      const invite = /^[A-Z2-9]{8}$/.test(entry) && database.invites.find(item => item.hash === hashToken(entry));
      const issuer = invite && database.users.find(account => account.id === invite.owner);
      if (!issuer) throw failure(404, 'Código inválido, usado ou expirado.');
      if (issuer.id === user.id) throw failure(400, 'O convite deve ser aceito pela outra conta.');
      if (pair || pairFor(database, issuer)) throw failure(409, 'Uma das contas já está vinculada.');
      const members = [issuer.id, user.id];
      const previous = database.archivedHouseholds?.find(item => members.every(member => item.members.includes(member)));
      database.couples.push({ id: randomUUID(), members: previous?.members ?? members, shared: [], household: previous?.household ?? emptyHousehold(), tasks: previous?.tasks ?? [], records: previous?.records ?? {} });
      if (previous) database.archivedHouseholds = database.archivedHouseholds.filter(item => item !== previous);
      database.invites = database.invites.filter(item => !members.includes(item.owner));
    } else if (action.type === 'share') {
      if (!pair) throw failure(409, 'Vincule as contas antes de compartilhar um lançamento.');
      if (typeof action.enabled !== 'boolean' || !user.wallet.entries.some(entry => entry.id === action.id && ['expense', 'income'].includes(entry.type))) {
        throw failure(400, 'Selecione uma receita ou despesa da sua carteira.');
      }
      pair.shared = pair.shared.filter(item => item.owner !== user.id || item.id !== action.id);
      if (action.enabled) pair.shared.push({ owner: user.id, id: action.id });
    } else if (action.type === 'unlink') {
      if (pair) {
        database.couples = database.couples.filter(item => item.id !== pair.id);
        if (pair.household?.expenses?.length || pair.household?.transfers?.length || pair.household?.fixed?.length || pair.tasks?.length || Object.keys(pair.records ?? {}).length) {
          database.archivedHouseholds ??= [];
          database.archivedHouseholds.push({ members: pair.members, household: pair.household, tasks: pair.tasks, records: pair.records, date: Date.now() });
        }
      }
    } else if (['expense', 'settlement', 'fixed', 'fixed-status'].includes(action.type)) {
      if (!pair || (action.pairId && action.pairId !== pair.id)) throw failure(409, 'Confira o vínculo antes de registrar despesas do casal.');
      updateHousehold(pair, action);
    } else {
      throw failure(400, 'Ação de vínculo desconhecida.');
    }
    return { ...coupleView(database, user), ...(code ? { code } : {}) };
  }, Boolean(action));
}
