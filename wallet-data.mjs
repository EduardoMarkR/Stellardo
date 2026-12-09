const fail = message => Object.assign(new Error(message), { status: 400 });
const limit = 99_999_999;
export const accountKinds = ['Conta corrente', 'Poupança', 'Carteira digital', 'Dinheiro'];
export const categories = ['Alimentação', 'Moradia', 'Transporte', 'Saúde', 'Lazer', 'Renda', 'Outros'];
export const emptyWallet = () => ({ accounts: [], entries: [], cards: [], purchases: [], reminders: [], budgets: [] });

function verify(condition, message) {
  if (!condition) throw fail(message);
}

function text(value, max = 65) {
  const clean = typeof value === 'string' ? value.trim() : '';
  verify(clean.length && clean.length <= max, 'Informe um nome ou descrição de até ' + max + ' caracteres.');
  return clean;
}

function integer(value, min = 1, max = limit) {
  verify(Number.isSafeInteger(value) && value >= min && value <= max, 'Confira o valor informado.');
  return value;
}

function choice(value, choices) {
  verify(choices.includes(value), 'Selecione uma opção válida.');
  return value;
}

function monthValue(value) {
  verify(typeof value === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(value), 'Informe um mês válido.');
  return value;
}

export function dateValue(value) {
  verify(typeof value === 'string' && /^20\d\d-\d\d-\d\d$/.test(value), 'Informe uma data válida.');
  const date = new Date(value + 'T00:00:00Z');
  verify(!Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value, 'Informe uma data válida.');
  return value;
}

function own(items, id) {
  const item = items.find(candidate => candidate.id === id);
  verify(item, 'Selecione um registro da sua carteira.');
  return item;
}

const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const categoryRules = [
  ['Alimentação', /\b(mercado|supermercado|padaria|restaurante|ifood|hortifruti|acougue|atacadao|lanchonete)\b/],
  ['Moradia', /\b(aluguel|condominio|energia|eletricidade|internet|agua|gas|iptu)\b/],
  ['Transporte', /\b(uber|gasolina|combustivel|posto|onibus|metro|pedagio|estacionamento)\b/],
  ['Saúde', /\b(farmacia|drogaria|hospital|clinica|consulta|laboratorio|dentista)\b/],
  ['Lazer', /\b(cinema|netflix|spotify|show|teatro|streaming)\b/]
];
export function suggestedCategory(description, type) {
  if (type === 'income') return /\b(salario|folha|proventos|remuneracao)\b/.test(normalize(description)) ? 'Renda' : 'Outros';
  return categoryRules.find(([, pattern]) => pattern.test(normalize(description)))?.[0] ?? 'Outros';
}

export function budgetSummary(wallet, month) {
  monthValue(month);
  const limits = new Map((wallet.budgets ?? []).filter(item => item.month === month).map(item => [item.category, item.limit]));
  const spent = new Map();
  let income = 0;
  let expenses = 0;
  let uncategorized = 0;
  for (const entry of wallet.entries) {
    if (!entry.date.startsWith(month)) continue;
    if (entry.type === 'income') income += entry.amount;
    if (entry.type !== 'expense' && entry.type !== 'bill') continue;
    const category = categories.includes(entry.category) ? entry.category : 'Outros';
    spent.set(category, (spent.get(category) ?? 0) + entry.amount);
    expenses += entry.amount;
    if (category === 'Outros') uncategorized++;
  }
  return { month, income, expenses, uncategorized, categories: categories.filter(category => category !== 'Renda' || spent.has(category))
    .map(category => ({ category, spent: spent.get(category) ?? 0, limit: limits.get(category) ?? 0 })) };
}

export function householdShares(amount, share) {
  const first = Math.round(amount * share / 100);
  return [first, amount - first];
}

export function householdTotals(expenses, transfers) {
  const paid = [0, 0];
  const assigned = [0, 0];
  for (const expense of expenses) {
    const [first, second] = householdShares(expense.amount, expense.share);
    paid[expense.payer === 'eduardo' ? 0 : 1] += expense.amount;
    assigned[0] += first;
    assigned[1] += second;
  }
  const outstanding = transfers.reduce((balance, item) => balance +
    (item.payer === 'eduardo' ? item.amount : -item.amount), paid[0] - assigned[0]);
  return { total: paid[0] + paid[1], paid, assigned, outstanding };
}

function importEntries(wallet, action, id) {
  const account = own(wallet.accounts, action.account);
  verify(Array.isArray(action.rows) && action.rows.length > 0 && action.rows.length <= 200, 'Selecione de 1 a 200 lançamentos por vez.');
  const imported = new Set(wallet.entries.filter(entry => entry.account === account.id).map(entry => entry.importKey).filter(Boolean));
  const source = choice(action.source, ['file', 'bank']);
  for (const [index, row] of action.rows.entries()) {
    verify(row && typeof row === 'object', 'O extrato contém um lançamento inválido.');
    const name = text(row.name);
    const date = dateValue(row.date);
    const type = choice(row.type, ['income', 'expense']);
    const amount = integer(row.amount);
    const key = source + ':' + text(row.reference, 260);
    if (imported.has(key)) continue;
    const category = row.category ? choice(row.category, categories) : suggestedCategory(name, type);
    wallet.entries.push({ id: id + '-' + index, type, account: account.id, name, date, amount, category, importKey: key });
    imported.add(key);
  }
}

export function adjacentMonth(month, offset) {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + offset, 1)).toISOString().slice(0, 7);
}

export function dateForMonthDay(month, dueDay) {
  const [year, number] = month.split('-').map(Number);
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return month + '-' + String(Math.min(last, dueDay)).padStart(2, '0');
}

export function walletInvoices(wallet) {
  const invoices = new Map();
  const cards = new Map(wallet.cards.map(card => [card.id, card]));
  for (const purchase of wallet.purchases) {
    const base = Math.floor(purchase.amount / purchase.installments);
    const extra = purchase.amount % purchase.installments;
    for (let part = 0; part < purchase.installments; part++) {
      const month = adjacentMonth(purchase.month, part);
      const key = purchase.card + ':' + month;
      const invoice = invoices.get(key) ?? {
        key, month, card: purchase.card, date: dateForMonthDay(month, cards.get(purchase.card).dueDay), amount: 0, paid: 0, details: []
      };
      const amount = base + Number(part < extra);
      invoice.amount += amount;
      invoice.details.push({ name: purchase.name, amount, part: part + 1, count: purchase.installments });
      invoices.set(key, invoice);
    }
  }
  for (const entry of wallet.entries) {
    if (entry.type === 'bill') {
      const invoice = invoices.get(entry.invoice);
      if (invoice) invoice.paid += entry.amount;
    }
  }
  return [...invoices.values()].map(invoice => ({ ...invoice, remaining: invoice.amount - invoice.paid }));
}

export function walletBalances(wallet) {
  const balances = new Map(wallet.accounts.map(account => [account.id, account.initial]));
  for (const entry of wallet.entries) {
    const sign = entry.type === 'income' ? 1 : -1;
    balances.set(entry.account, balances.get(entry.account) + sign * entry.amount);
    if (entry.type === 'transfer') balances.set(entry.target, balances.get(entry.target) + entry.amount);
  }
  return balances;
}

export function applyWalletAction(wallet, action, id) {
  const next = structuredClone(wallet);
  if (action.type === 'account') {
    next.accounts.push({ id, name: text(action.name), kind: choice(action.kind, accountKinds), initial: integer(action.initial, -limit) });
  } else if (action.type === 'entry') {
    const type = choice(action.entryType, ['income', 'expense', 'transfer']);
    const account = own(next.accounts, action.account).id;
    const entry = { id, type, account, name: text(action.name), date: dateValue(action.date), amount: integer(action.amount) };
    if (type === 'transfer') {
      entry.target = own(next.accounts, action.target).id;
      verify(entry.target !== account, 'Escolha duas contas diferentes para transferir.');
    } else {
      entry.category = choice(action.category, categories);
    }
    if (type === 'expense' && action.dueDate != null) entry.dueDate = dateValue(action.dueDate);
    next.entries.push(entry);
  } else if (action.type === 'entry-due-date') {
    const entry = own(next.entries, action.id);
    verify(entry.type === 'expense', 'Selecione uma despesa.');
    if (action.dueDate === null) delete entry.dueDate;
    else entry.dueDate = dateValue(action.dueDate);
  } else if (action.type === 'card') {
    next.cards.push({ id, name: text(action.name), limit: integer(action.limit, 0), dueDay: integer(action.dueDay, 1, 31) });
  } else if (action.type === 'purchase') {
    const amount = integer(action.amount);
    const installments = integer(action.installments, 1, 60);
    verify(installments <= amount, 'Cada parcela precisa ter pelo menos R$ 0,01.');
    next.purchases.push({ id, name: text(action.name), card: own(next.cards, action.card).id, amount, installments, month: monthValue(action.month) });
  } else if (action.type === 'pay') {
    const invoice = walletInvoices(next).find(item => item.key === action.invoice);
    verify(invoice && invoice.remaining > 0, 'Esta fatura já está quitada ou não existe.');
    const card = own(next.cards, invoice.card);
    next.entries.push({ id, type: 'bill', invoice: invoice.key, name: 'Fatura · ' + card.name,
      account: own(next.accounts, action.account).id, amount: invoice.remaining, date: dateValue(action.date) });
  } else if (action.type === 'reminder') {
    next.reminders.push({ id, name: text(action.name), amount: integer(action.amount), date: dateValue(action.date), completed: false });
  } else if (action.type === 'reminder-status') {
    const reminder = own(next.reminders, action.id);
    verify(typeof action.completed === 'boolean', 'Informe a situação do vencimento.');
    reminder.completed = action.completed;
  } else if (action.type === 'budget') {
    const month = monthValue(action.month);
    const category = choice(action.category, categories);
    const amount = integer(action.limit, 0);
    next.budgets = (next.budgets ?? []).filter(item => item.month !== month || item.category !== category);
    if (amount > 0) next.budgets.push({ month, category, limit: amount });
  } else if (action.type === 'import') {
    importEntries(next, action, id);
  } else if (action.type === 'category') {
    const entry = own(next.entries, action.id);
    verify(entry.type === 'expense' || entry.type === 'income', 'Selecione uma receita ou despesa.');
    entry.category = choice(action.category, categories);
  } else {
    throw fail('Ação da carteira desconhecida.');
  }
  return next;
}
