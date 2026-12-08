import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createCloudHandler } from '../cloud-api.mjs';

test('login sem código para conta nova e vinculação segura de conta anterior', async t => {
  const owner = 'owner@example.invalid';
  const partner = 'partner@example.invalid';
  const oldPassword = randomBytes(20).toString('hex');
  const firstAccess = randomBytes(10).toString('hex').toUpperCase();
  const accounts = { users: [], sessions: [],
    cloud: { allowedEmails: [owner, partner], ownerSetup: {
      email: owner, hash: createHash('sha256').update(firstAccess).digest('hex'), expires: Date.now() + 60_000,
    } } };
  const state = { accounts, games: {} };
  const identities = {
    'owner.fake.jwt': { authId: randomUUID(), email: owner, displayName: 'Eduardo' },
    'partner.fake.jwt': { authId: randomUUID(), email: partner, displayName: 'Stella' },
    'third.fake.jwt': { authId: randomUUID(), email: 'outside@example.invalid', displayName: 'Outro' },
  };
  const cloud = createCloudHandler({
    limit: async () => true,
    transaction: async (key, action, write) => {
      const draft = structuredClone(state[key]);
      const result = await action(draft);
      if (write) state[key] = draft;
      return result;
    },
  }, async jwt => identities[jwt] ?? null);
  async function send(path, { body, jwt, legacy, room } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (jwt) headers['X-Stellardo-Supabase'] = 'Bearer ' + jwt;
    if (legacy || room) headers['X-Stellardo-Authorization'] = 'Bearer ' + (legacy || room);
    const response = await cloud(new Request('https://isolated.invalid/api/' + path, {
      method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body),
    }));
    return { status: response.status, data: await response.json() };
  }

  const old = await send('signup', { body: { email: owner, name: 'Eduardo', password: oldPassword, invite: firstAccess } });
  assert.equal(old.status, 200);
  const account = await send('wallet', { legacy: old.data.token,
    body: { type: 'account', name: 'Conta de teste', kind: 'Conta corrente', initial: 0 } });
  assert.equal(account.status, 200);
  const accountId = account.data.accounts[0].id;
  assert.equal((await send('wallet', { legacy: old.data.token, body: {
    type: 'entry', entryType: 'expense', name: 'Registro de teste', category: 'Moradia',
    amount: 2250, date: '2026-12-08', account: accountId,
  } })).status, 200);

  assert.equal((await send('auth/profile', { body: {} })).status, 401);
  assert.equal((await send('auth/profile', { jwt: 'unknown.fake.jwt', body: {} })).status, 401);
  assert.equal((await send('auth/profile', { jwt: 'third.fake.jwt', body: {} })).status, 403);
  const ownerJwt = 'owner.fake.jwt';
  const partnerJwt = 'partner.fake.jwt';
  assert.equal((await send('auth/profile', { jwt: ownerJwt, body: {} })).data.code, 'previous_password_required');
  assert.equal((await send('auth/profile', { jwt: ownerJwt, body: { password: 'incorrect-password' } })).status, 403);
  const linked = await send('auth/profile', { jwt: ownerJwt, body: { password: oldPassword } });
  assert.equal(linked.data.user.id, old.data.user.id);
  assert.equal((await send('wallet', { jwt: ownerJwt })).data.entries[0].amount, 2250);
  assert.equal((await send('wallet', { legacy: old.data.token })).data.entries[0].amount, 2250);

  const created = await send('auth/profile', { jwt: partnerJwt, body: {} });
  assert.equal(created.status, 200);
  assert.deepEqual((await send('wallet', { jwt: partnerJwt })).data.entries, []);
  const invite = await send('couple', { jwt: ownerJwt, body: { type: 'invite' } });
  const pair = await send('couple', { jwt: partnerJwt, body: { type: 'accept', code: invite.data.code } });
  assert.equal(pair.data.partner.name, 'Eduardo');
  assert.equal((await send('couple', { jwt: ownerJwt, body: {
    type: 'fixed', pairId: pair.data.pairId, month: '2026-12', description: 'Despesa fixa de teste',
    amount: 9500, payer: 'eduardo', share: 50, dueDay: 10,
  } })).status, 200);
  assert.equal((await send('couple', { jwt: partnerJwt })).data.household.fixed[0].amount, 9500);

  const game = await send('games/rooms', { jwt: ownerJwt, body: { mode: 'match', profile: 'Eduardo' } });
  const route = 'games/rooms/' + game.data.state.code;
  const guest = await send(route + '/join', { jwt: partnerJwt, body: {} });
  assert.equal(guest.status, 200);
  assert.equal((await send(route, { jwt: ownerJwt, room: game.data.token })).data.phase, 'playing');

  await t.test('Educador usa Groq após autorização e envia somente o resumo agregado', async t => {
    const oldGroqKey = process.env.GROQ_API_KEY;
    process.env.GROQ_API_KEY = 'groq-test-only';
    t.after(() => {
      if (oldGroqKey === undefined) delete process.env.GROQ_API_KEY;
      else process.env.GROQ_API_KEY = oldGroqKey;
    });
    let quotaExceeded = false;
    const provider = t.mock.method(globalThis, 'fetch', async (url, options) => {
      assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
      assert.equal(options.headers.Authorization, 'Bearer groq-test-only');
      const request = JSON.parse(options.body);
      assert.equal(request.model, 'openai/gpt-oss-20b');
      const input = JSON.parse(request.messages[1].content);
      assert.equal(input.resumo.current.expenses, 2250);
      assert.equal(input.pergunta, 'Como revisar meu orçamento?');
      assert.doesNotMatch(options.body, /Registro de teste|owner@example\.invalid/);
      if (quotaExceeded) return new Response(null, { status: 429 });
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content: 'Revise os gastos da categoria Moradia.' } }] });
    });
    const filter = { scope: 'personal', month: '2026-12' };
    const check = body => send('finance/coach', { jwt: ownerJwt, body: { ...filter, ...body } });
    const ask = { type: 'ask', question: 'Como revisar meu orçamento?', history: [] };
    assert.equal((await check({ type: 'summary' })).data.available, true);
    assert.equal((await check(ask)).status, 400);
    assert.equal(provider.mock.callCount(), 0);
    const answer = await check({ ...ask, agreed: true });
    assert.equal(answer.status, 200);
    assert.equal(answer.data.reply, 'Revise os gastos da categoria Moradia.');
    quotaExceeded = true;
    assert.equal((await check({ ...ask, agreed: true })).status, 502);
    assert.equal(provider.mock.callCount(), 2);
  });

  await t.test('trocar para Groq exige nova autorização das duas pessoas no Conselheiro', async t => {
    const keys = ['GROQ_API_KEY', 'OPENAI_API_KEY', 'STELLARDO_OPENAI_MODEL'];
    const previous = keys.map(key => [key, process.env[key]]);
    t.after(() => {
      for (const [key, value] of previous) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    });
    delete process.env.GROQ_API_KEY;
    process.env.OPENAI_API_KEY = 'openai-test-only';
    process.env.STELLARDO_OPENAI_MODEL = 'model-test-only';
    const pairId = pair.data.pairId;
    const room = (jwt, body) => send('relationship', { jwt, body: body && { pairId, ...body } });
    const consent = { type: 'consent', enabled: true };
    assert.equal((await room(ownerJwt, consent)).status, 200);
    assert.equal((await room(partnerJwt, consent)).data.partnerApproved, true);
    const firstId = randomUUID();
    const latestId = randomUUID();
    assert.equal((await room(ownerJwt, { type: 'message', id: firstId, text: 'Quero combinar melhor a rotina.' })).status, 200);
    assert.equal((await room(partnerJwt, { type: 'message', id: latestId, text: 'Podemos conversar no fim do dia.' })).status, 200);

    process.env.GROQ_API_KEY = 'groq-test-only';
    const provider = t.mock.method(globalThis, 'fetch', async (url, options) => {
      assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
      assert.equal(options.headers.Authorization, 'Bearer groq-test-only');
      const request = JSON.parse(options.body);
      assert.deepEqual(JSON.parse(request.messages[1].content), [
        { autor: 'Pessoa A', mensagem: 'Quero combinar melhor a rotina.' },
        { autor: 'Pessoa B', mensagem: 'Podemos conversar no fim do dia.' },
      ]);
      assert.doesNotMatch(options.body, new RegExp(pairId));
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content: 'Que horário funciona para vocês dois?' } }] });
    });
    const ask = { type: 'ask', latestId };
    assert.equal((await room(ownerJwt)).data.approved, false);
    assert.equal((await room(ownerJwt, ask)).status, 403);
    assert.equal((await room(ownerJwt, consent)).data.partnerApproved, false);
    assert.equal((await room(ownerJwt, ask)).status, 403);
    assert.equal(provider.mock.callCount(), 0);
    assert.equal((await room(partnerJwt, consent)).data.partnerApproved, true);
    assert.equal((await room(ownerJwt, ask)).data.messages.at(-1).text, 'Que horário funciona para vocês dois?');
    assert.equal((await room(partnerJwt)).data.messages.at(-1).author, 'Conselheiro Amoroso');
    assert.equal((await room(partnerJwt, { ...consent, enabled: false })).data.approved, false);
    assert.equal((await room(ownerJwt, ask)).status, 403);
    assert.equal(provider.mock.callCount(), 1);
  });
});

test('cadastro aberto opcional mantém os registros separados por casal', async () => {
  const people = ['Lia', 'Noor', 'Caio', 'Rafa'];
  const state = { accounts: { users: [], sessions: [], cloud: {} }, games: {} };
  const identities = new Map(people.map((name, index) => [name + '.fake.jwt',
    { authId: randomUUID(), displayName: name, email: 'profile-' + index + '@example.invalid' }]));
  const cloud = createCloudHandler({
    limit: async () => true,
    transaction: async (key, fn, write) => {
      const payload = structuredClone(state[key]);
      const value = await fn(payload);
      if (write) state[key] = payload;
      return value;
    },
  }, async token => identities.get(token), undefined, { publicSignup: true });

  async function send(person, route, body) {
    const response = await cloud(new Request('https://isolated.invalid/api/' + route, {
      headers: { 'X-Stellardo-Supabase': 'Bearer ' + person + '.fake.jwt', 'Content-Type': 'application/json' },
      method: body === undefined ? 'GET' : 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    }));
    return { status: response.status, body: await response.json() };
  }
  for (const name of people) assert.equal((await send(name, 'auth/profile', {})).body.user.name, name);
  for (const [first, second] of [[people[0], people[1]], [people[2], people[3]]]) {
    const { body } = await send(first, 'couple', { type: 'invite' });
    assert.ok(body.code);
    assert.equal((await send(second, 'couple', { type: 'accept', code: body.code })).body.partner.name, first);
  }
  const firstPair = (await send(people[0], 'couple')).body;
  const otherPair = (await send(people[2], 'couple')).body;
  assert.notEqual(firstPair.pairId, otherPair.pairId);
  const goal = { id: randomUUID(), title: 'Meta de teste', kind: 'money', scope: 'casal',
    target: 25000, deadline: '', entries: [] };
  const save = { kind: 'coupleGoals', value: [goal], pairId: firstPair.pairId, version: 0 };
  assert.equal((await send(people[0], 'records', save)).status, 200);
  assert.equal((await send(people[1], 'records')).body.records.coupleGoals.value[0].id, goal.id);
  assert.deepEqual((await send(people[2], 'records')).body.records.coupleGoals.value, []);
  assert.equal((await send(people[2], 'records', save)).status, 409);
});
