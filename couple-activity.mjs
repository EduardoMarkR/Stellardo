import { randomUUID } from 'node:crypto';

function reached(goal) {
  return goal.entries.reduce((sum, entry) => sum + entry.amount, 0) >= goal.target;
}

function describeChanges(kind, oldValue, newValue) {
  const previous = new Map(oldValue.map(item => [item.id, item]));
  if (kind === 'market') {
    return newValue.flatMap(list => {
      const before = previous.get(list.id);
      if (!before || (list.fitWeekStart && list.fitWeekStart !== before.fitWeekStart)) {
        return [{ title: 'Nova lista de compras', detail: list.name }];
      }
      const known = new Set(before.items.map(item => item.id));
      const added = list.items.filter(item => !known.has(item.id)).length;
      return added ? [{
        title: added === 1 ? 'Novo item na lista de compras' : 'Novos itens na lista de compras',
        detail: list.name,
      }] : [];
    });
  }
  return newValue.flatMap(goal => {
    const before = previous.get(goal.id);
    if (!before) return [{ title: 'Nova meta do casal', detail: goal.title }];
    if (!reached(before) && reached(goal)) return [{ title: 'Meta do casal alcançada', detail: goal.title }];
    return [];
  });
}

export function recordCoupleActivity(pair, user, kind, previous, current) {
  if (!pair || (kind !== 'market' && kind !== 'coupleGoals')) return;
  const recipient = pair.members.find(id => id !== user.id);
  if (!recipient) return;
  const changes = describeChanges(kind, previous, current);
  if (!changes.length) return;
  const createdAt = new Date().toISOString();
  const events = changes.map(change => ({
    ...change, id: randomUUID(), recipient, actor: user.name, kind, createdAt, read: false,
  }));
  const byRecipient = (pair.activity ?? []).filter(event => event.recipient === recipient);
  const other = (pair.activity ?? []).filter(event => event.recipient !== recipient);
  pair.activity = [...other, ...[...events.reverse(), ...byRecipient].slice(0, 60)];
  return recipient;
}

export function updateCoupleDevice(user, database, { type, token }) {
  if (!['register', 'unregister'].includes(type) || typeof token !== 'string' ||
    !/^(?:Expo|Exponent)PushToken\[[\w-]{10,160}\]$/.test(token)) {
    throw Object.assign(new Error('Dispositivo de notificação inválido.'), { status: 400 });
  }
  if (type === 'register') {
    for (const account of database.users) {
      if (account.couplePushTokens?.includes(token)) {
        account.couplePushTokens = account.couplePushTokens.filter(value => value !== token);
      }
    }
    user.couplePushTokens = [token, ...(user.couplePushTokens ?? [])].slice(0, 5);
  } else if (user.couplePushTokens?.includes(token)) {
    user.couplePushTokens = user.couplePushTokens.filter(value => value !== token);
  }
  return { ok: true };
}

export function readCoupleActivity(pair, user, action) {
  if (action && action.type !== 'read' && action.type !== 'readAll') {
    throw Object.assign(new Error('Ação de aviso inválida.'), { status: 400 });
  }
  const events = (pair?.activity ?? []).filter(event => event.recipient === user.id);
  if (action) for (const event of events) {
    if (action.type === 'readAll' || event.id === action.id) event.read = true;
  }
  return { viewer: user.id, linked: Boolean(pair), events: events.map(({ recipient, ...event }) => event) };
}
