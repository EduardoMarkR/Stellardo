import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createSimulator } from './server.mjs';
import { fitMarketName, syncFitShopping } from '../src/fit-shopping.mjs';
import { planFitWeek } from '../../fit-menu.mjs';
import { dateForMonthDay, householdShares, householdTotals } from '../../wallet-data.mjs';

test('despesas do casal calculam as partes, preservam a divisão fixa e registram acertos uma vez', async () => {
  assert.deepEqual(householdShares(101, 50), [51, 50]);
  const handle = await createSimulator();
  const month = '2026-12';
  async function call(profile, body, expected = 200) {
    const response = await handle('/preview/' + profile + '/couple', {
      method: body ? 'POST' : 'GET', body: body && JSON.stringify({ month, ...body }),
    });
    const data = await response.json();
    assert.equal(response.status, expected, data.error);
    return data;
  }
  const { pairId } = await call('eduardo');
  const expense = { type: 'expense', pairId, payer: 'eduardo', amount: 1000 };
  const personal = { ...expense, requestId: randomUUID(), share: 100, description: 'Despesa individual de teste' };
  await call('eduardo', personal);
  await call('eduardo', personal);
  const fixed = { type: 'fixed', pairId, requestId: randomUUID(), payer: 'eduardo', share: 25,
    dueDay: 15, amount: 12000, description: 'Despesa fixa de teste' };
  await call('eduardo', fixed);
  await call('eduardo', fixed);
  const { household } = await call('stella');
  assert.equal(household.fixed.length, 1);
  assert.equal(household.fixed[0].share, 25);
  const payment = { ...expense, fixedId: household.fixed[0].id, description: fixed.description, amount: fixed.amount, share: fixed.share };
  await call('eduardo', payment);
  await call('stella', payment, 409);
  const afterPayment = (await call('stella')).household;
  assert.deepEqual(householdTotals(afterPayment.expenses, afterPayment.transfers),
    { total: 13000, paid: [13000, 0], assigned: [4000, 9000], outstanding: 9000 });
  const transfer = { type: 'settlement', pairId, requestId: randomUUID(), payer: 'stella', amount: 3500 };
  await call('stella', transfer);
  await call('stella', transfer);
  await call('stella', { ...transfer, requestId: randomUUID(), amount: 5501 }, 409);
  const afterTransfer = (await call('eduardo')).household;
  assert.equal(afterTransfer.expenses.length, 2);
  assert.equal(afterTransfer.transfers.length, 1);
  assert.equal(householdTotals(afterTransfer.expenses, afterTransfer.transfers).outstanding, 5500);
});

test('vencimentos avulsos são validados e podem ser atualizados na carteira e no casal', async () => {
  assert.equal(dateForMonthDay('2028-02', 31), '2028-02-29');
  const handle = await createSimulator();
  async function call(profile, path, body, expected = 200) {
    const response = await handle('/preview/' + profile + '/' + path, {
      method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    });
    assert.equal(response.status, expected);
    return response.json();
  }
  const { pairId } = await call('eduardo', 'couple');
  const dueDate = '2028-02-29';
  const expense = { type: 'expense', pairId, month: '2028-01', payer: 'eduardo', amount: 1000, share: 50, description: 'Conta variável' };
  await call('eduardo', 'couple', { ...expense, dueDate: '2027-02-29' }, 400);
  await call('eduardo', 'couple', { ...expense, dueDate });
  const [created] = (await call('stella', 'couple')).household.expenses;
  assert.equal(created.dueDate, dueDate);
  const edit = { ...expense, id: created.id, version: created.version };
  const [updated] = (await call('stella', 'couple', edit)).household.expenses;
  assert.equal(updated.dueDate, dueDate);
  const [cleared] = (await call('stella', 'couple', { ...edit, version: updated.version, dueDate: null })).household.expenses;
  assert.equal(cleared.dueDate, undefined);

  const { accounts: [account] } = await call('eduardo', 'wallet', { type: 'account', kind: 'Dinheiro', name: 'Caixa', initial: 0 });
  const entry = { type: 'entry', entryType: 'expense', account: account.id,
    name: expense.description, amount: expense.amount, date: '2028-01-20', category: 'Outros' };
  const { entries: [personal] } = await call('eduardo', 'wallet', { ...entry, dueDate });
  assert.equal(personal.dueDate, dueDate);
  const change = { type: 'entry-due-date', id: personal.id };
  await call('eduardo', 'wallet', { ...change, dueDate: '2028-04-31' }, 400);
  const { entries: [edited] } = await call('eduardo', 'wallet', { ...change, dueDate: '2028-03-05' });
  assert.equal(edited.dueDate, '2028-03-05');
  assert.equal(edited.date, entry.date);
});

test('dois perfis compartilham registros e jogos sem escrever no Supabase', async () => {
  const handle = await createSimulator();
  async function call(profile, path, body, token, status = 200) {
    const response = await handle('/preview/' + profile + '/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
      authorization: token && 'Bearer ' + token,
    });
    const data = await response.json();
    assert.equal(response.status, status, data.error);
    return data;
  }
  const e = 'eduardo';
  const s = 'stella';
  const p = (await call(e, 'profile')).user;
  const q = (await call(s, 'profile')).user;
  assert.notEqual(p.id, q.id);
  const couple = await call(e, 'couple');
  const pairId = couple.pairId;
  assert.equal(couple.household.expenses.length, 0);
  await call(e, 'couple', { type: 'fixed', pairId, month: '2026-12',
    description: 'Teste', amount: 8000, payer: e, share: 50, dueDay: 15 });
  assert.equal((await call(s, 'couple')).household.fixed[0].amount, 8000);
  const activity = { id: randomUUID(), title: 'Teste de tarefa', type: 'save', version: 0, pairId,
    category: 'Limpeza', due: '', note: '', assignee: q.id };
  const created = await call(e, 'chores', activity);
  await call(s, 'chores', { pairId, type: 'check', id: activity.id, version: created.tasks[0].version, done: true });
  assert.equal((await call(e, 'chores')).tasks[0].completedBy, q.id);
  const record = await call(e, 'records');
  const personal = { id: randomUUID(), title: 'Meta individual de teste', scope: 'individual', kind: 'money',
    target: 10000, deadline: '', entries: [] };
  await call(e, 'records', { pairId, kind: 'personalGoals', version: record.records.personalGoals.version, value: [personal] });
  assert.deepEqual((await call(s, 'records')).records.personalGoals.value, []);
  const goal = { id: randomUUID(), title: 'Meta compartilhada de teste', scope: 'casal', kind: 'steps',
    target: 3, deadline: '2027-01-10', entries: [] };
  await call(e, 'records', { pairId, kind: 'coupleGoals', version: record.records.coupleGoals.version, value: [goal] });
  const sharedGoals = (await call(s, 'records')).records.coupleGoals;
  await call(s, 'records', { pairId, kind: 'coupleGoals', version: sharedGoals.version,
    value: [{ ...goal, entries: [{ person: s, amount: 1 }] }] });
  assert.equal((await call(e, 'records')).records.coupleGoals.value[0].entries[0].amount, 1);
  const list = { id: randomUUID(), name: 'Teste de lista', items: [{ id: randomUUID(), name: 'Arroz', quantity: '1', done: false }] };
  await call(e, 'records', { pairId, kind: 'market', version: record.records.market.version, value: [list] });
  assert.equal((await call(s, 'records')).records.market.value[0].items[0].name, 'Arroz');
  const date = { id: randomUUID(), name: 'Teste de data', date: '2027-01-12', lead: 3, yearly: true };
  await call(s, 'records', { pairId, kind: 'dates', version: 0, value: [date] });
  assert.equal((await call(e, 'records')).records.dates.value[0].lead, 3);
  const original = await call(e, 'games/rooms', { mode: 'match' }, undefined, 201);
  assert.equal(original.state.profile, p.name);
  const room = 'games/rooms/' + original.state.code;
  await call(e, room + '/join', {}, undefined, 409);
  const joined = await call(s, room + '/join', {});
  assert.equal(joined.state.profile, q.name);
  assert.equal(joined.state.partner, p.name);
  await call(s, room, undefined, original.token, 401);
  await call(e, room + '/play', { type: 'choice', choice: 0, round: 0 }, original.token);
  const result = await call(s, room + '/play', { type: 'choice', choice: 0, round: 0 }, joined.token);
  assert.equal(result.score, 1);
  const latestId = randomUUID();
  await call(e, 'relationship', { pairId, type: 'message', id: latestId, text: 'Mensagem de teste' });
  await call(e, 'relationship', { pairId, type: 'ask', latestId }, undefined, 403);
  await call(e, 'relationship', { pairId, type: 'consent', enabled: true });
  await call(s, 'relationship', { pairId, type: 'consent', enabled: true });
  const response = await call(s, 'relationship', { pairId, type: 'ask', latestId });
  assert.match(response.messages.at(-1).text, /^Exemplo do simulador/);
  const coach = await call(e, 'finance/coach', { type: 'ask', month: '2026-12', scope: 'house',
    question: 'Pergunta de teste', agreed: true, history: [] });
  assert.match(coach.reply, /^Exemplo do simulador/);
});

test('Casal Fit publica uma lista compartilhada sem duplicar e conserva compras da mesma semana', async () => {
  const deliveries = [];
  const handle = await createSimulator({ sendCouplePush: async devices => deliveries.push(devices) });
  const forProfile = profile => async (path, body) => {
    const response = await handle('/preview/' + profile + '/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
    return data;
  };
  const first = forProfile('eduardo');
  const second = forProfile('stella');
  const start = '2026-12-07';
  const { shopping } = planFitWeek({ allergies: 'laticínios' });
  const [id1, id2] = await Promise.all([
    syncFitShopping(first, shopping, start, randomUUID),
    syncFitShopping(second, shopping, start, randomUUID),
  ]);
  assert.equal(id1, id2);
  const records = await second('records');
  const market = records.records.market;
  assert.equal(market.value.length, 1);
  const [list] = market.value;
  assert.equal(list.name, fitMarketName);
  assert.deepEqual(list.items.map(({ name, quantity }) => [name, quantity]),
    shopping.map(({ name, amount, unit }) => [name, amount + ' ' + unit]));
  assert.equal((await first('notifications')).events.length, 0);
  const [notice] = (await second('notifications')).events;
  assert.equal(notice.title, 'Nova lista de compras');
  assert.equal(notice.detail, fitMarketName);
  assert.equal(notice.read, false);
  assert.equal((await second('notifications', { type: 'read', id: notice.id })).events[0].read, true);
  await second('records', { kind: 'market', pairId: records.pairId, version: market.version,
    value: [{ ...list, items: [{ ...list.items[0], done: true }, ...list.items.slice(1)] }] });
  await syncFitShopping(first, shopping, start, randomUUID);
  assert.equal((await first('records')).records.market.value[0].items[0].done, true);
  await syncFitShopping(first, shopping, '2026-12-14', randomUUID);
  const updated = (await second('records')).records.market.value;
  assert.equal(updated[0].items[0].done, false);
  assert.equal(updated.length, 1);
  const current = await second('records');
  const firstDevice = 'ExpoPushToken[example-first-device]';
  const secondDevice = 'ExpoPushToken[example-second-device]';
  await first('notifications/device', { type: 'register', token: firstDevice });
  await second('notifications/device', { type: 'register', token: secondDevice });
  const id = randomUUID();
  const goal = { id, title: 'Meta do casal de teste', kind: 'steps', scope: 'casal', target: 1, deadline: '', entries: [] };
  const writeGoal = (value, version) => second('records', {
    kind: 'coupleGoals', pairId: current.pairId, value, version,
  });
  await writeGoal([goal], current.records.coupleGoals.version);
  await writeGoal([{ ...goal, entries: [{ person: 'stella', amount: 1 }] }], current.records.coupleGoals.version + 1);
  assert.deepEqual(deliveries, [[firstDevice], [firstDevice]]);
  await first('notifications/device', { type: 'unregister', token: firstDevice });
  await writeGoal([{ ...goal, id: randomUUID() }], current.records.coupleGoals.version + 2);
  assert.equal(deliveries.length, 2);
  assert.deepEqual((await first('notifications')).events.map(event => event.title), [
    'Nova meta do casal', 'Meta do casal alcançada', 'Nova meta do casal',
  ]);
  assert.equal((await second('notifications')).events.length, 2);
  await first('couple', { type: 'unlink' });
  assert.equal(await syncFitShopping(first, shopping, start, randomUUID), null);
});
