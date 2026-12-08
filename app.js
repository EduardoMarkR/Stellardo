const icons = {
  home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/>',
  wallet: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M21 10h-5a2 2 0 0 0 0 4h5M3 8l12-5"/>',
  heart: '<path d="M20.8 8.8c0 4-8.8 10-8.8 10s-8.8-6-8.8-10a4.5 4.5 0 0 1 8.8-1 4.5 4.5 0 0 1 8.8 1Z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  share: '<path d="M6 12h12M14 8l4 4-4 4M6 8l-4 4 4 4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  up: '<path d="m6 17 12-10M9 7h9v9"/>',
  down: '<path d="m6 7 12 10M9 17h9V8"/>',
  right: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  care: '<path d="M20.8 8.8c0 4-8.8 10-8.8 10s-8.8-6-8.8-10a4.5 4.5 0 0 1 8.8-1 4.5 4.5 0 0 1 8.8 1Z"/><path d="M9 12h6m-3-3v6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sparkle: '<path d="M12 2c.9 6.1 3.9 9.1 10 10-6.1.9-9.1 3.9-10 10-.9-6.1-3.9-9.1-10-10 6.1-.9 9.1-3.9 10-10Z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  clipboard: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M9 13l2 2 4-4"/>',
  cooking: '<path d="M6 14v5h12v-5a4 4 0 0 0 0-8h-2a4 4 0 0 0-8 0H6a4 4 0 0 0 0 8ZM6 16h12"/>',
  basket: '<path d="M3 9h18l-2 10H5L3 9Zm4 0 3-5m7 5-3-5M9 12l.7 4m5.3-4-.7 4"/>',
  clue: '<path d="M9 19h6m-5 3h4M8 16c0-2-3-3-3-7a7 7 0 0 1 14 0c0 4-3 5-3 7Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  vote: '<path d="m8 10-3-4 8-4 3 5M3 11h18v9H3zM9 15h6m-6-6 3-1"/>'
};

for (const element of [
  ...document.querySelectorAll('[data-icon]'),
  ...document.querySelector('#expense-row').content.querySelectorAll('[data-icon]'),
  ...document.querySelector('#goal-card').content.querySelectorAll('[data-icon]')
]) {
  element.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + icons[element.dataset.icon] + '</svg>';
}

const categoryNames = ['Moradia', 'Alimentação', 'Transporte', 'Outros'];
const chartColors = ['#9b79c9', '#e5a2bf', '#83afd4', '#a4cbba'];
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const period = document.querySelector('#period');
const scopeButtons = [...document.querySelectorAll('[data-scope]')];
let scope = 'individual';
let dashboardWallet;
let recordBridge;


function updateDashboard() {
  if (!period.validity.valid) period.value = householdCurrentMonth;
  const isCouple = scope === 'casal';
  const month = period.value;
  const entries = (isCouple ? liveHousehold?.household.expenses ?? [] : dashboardWallet?.entries ?? [])
    .filter(entry => isCouple ? entry.month === month : entry.date.startsWith(month));
  const expenses = entries.filter(entry => isCouple || ['expense','bill'].includes(entry.type));
  const total = expenses.reduce((sum, entry) => sum + entry.amount, 0);
  const income = entries.filter(entry => entry.type === 'income').reduce((sum, entry) => sum + entry.amount, 0);
  const categories = categoryNames.map((name, index) => expenses.filter(entry => index === categoryNames.length - 1
    ? !categoryNames.slice(0, -1).includes(entry.category) : entry.category === name)
    .reduce((sum, entry) => sum + entry.amount, 0));
  get('dashboard-income-card').hidden = get('dashboard-balance-card').hidden = isCouple;
  get('balance').textContent = entries.length ? brl(income - total) : '—';
  get('income').textContent = entries.some(entry => entry.type === 'income') ? brl(income) : '—';
  get('expenses').textContent = expenses.length ? brl(total) : '—';
  get('chart-total').textContent = expenses.length ? brl(total) : '—';
  get('overview-status').textContent = !recordBridge ? 'Entre para acompanhar seus lançamentos.' : isCouple && !liveHousehold
    ? 'Vinculem as contas para ver as despesas da casa.' : entries.length ? 'Seus registros no mês selecionado' : 'Nenhum lançamento neste mês.';
  const goal = goals.find(item => item.scope === scope);
  const saved = goal?.entries.reduce((sum, entry) => sum + entry.amount, 0) ?? 0;
  const percent = goal ? Math.min(100, Math.floor(saved * 100 / goal.target)) : 0;
  get('goal-scope').textContent = isCouple ? 'Meta do casal' : 'Meta individual';
  get('goal-title').textContent = goal?.title ?? 'Nenhuma meta cadastrada';
  get('goal-saved').textContent = goal ? formatGoalAmount(goal, saved) : '';
  get('goal-target').textContent = goal ? 'de ' + formatGoalAmount(goal, goal.target) : '';
  get('goal-progress').hidden = !goal;
  get('goal-progress').value = percent;
  get('goal-caption').textContent = goal ? percent + '% da meta alcançada' : '';

  let start = 0;
  const segments = categories.map((amount, index) => {
    const end = total ? start + amount / total * 100 : 0;
    const segment = chartColors[index] + ' ' + start + '% ' + end + '%';
    start = end;
    return segment;
  });
  get('ring').style.background = total ? 'conic-gradient(' + segments.join(',') + ')' : '#ede6f4';
  get('categories').replaceChildren(...categories.flatMap((amount, index) => {
    if (!amount) return [];
    const row = document.createElement('li');
    const dot = document.createElement('span');
    const value = document.createElement('strong');
    dot.className = 'category-dot';
    dot.style.background = chartColors[index];
    value.textContent = brl(amount);
    row.append(dot, isCouple ? 'Despesas da casa' : categoryNames[index], value);
    return [row];
  }));
}

for (const button of scopeButtons) {
  button.addEventListener('click', () => {
    scope = button.dataset.scope;
    for (const option of scopeButtons) option.setAttribute('aria-pressed', String(option === button));
    updateDashboard();
  });
}
period.addEventListener('change', updateDashboard);

const get = id => document.getElementById(id);
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
const navViews = document.querySelectorAll('[data-view]');
const views = {
  inicio: { container: 'home-view', heading: 'welcome-title', label: 'Visão geral', title: 'Início' },
  carteira: { container: 'wallet-view', heading: 'wallet-title', label: 'Carteira', title: 'Carteira' },
  educador: { container: 'coach-view', heading: 'coach-title', label: 'Carteira / Educador financeiro', title: 'Educador financeiro', nav: 'carteira' },
  login: { container: 'login-view', heading: 'login-title', label: 'Minha conta', title: 'Minha conta' },
  casal: { container: 'couple-view', heading: 'couple-title', label: 'Casal', title: 'Casal' },
  metas: { container: 'goals-view', heading: 'goals-title', label: 'Metas', title: 'Metas' },
  compartilhados: { container: 'shared-view', heading: 'link-title', label: 'Compartilhados', title: 'Compartilhados' },
  datas: { container: 'dates-view', heading: 'dates-title', label: 'Casal / Datas especiais', title: 'Datas especiais', nav: 'casal' },
  casamenteiro: { container: 'relationship-view', heading: 'relationship-title', label: 'Casal / Chat Casamenteiro', title: 'Chat Casamenteiro', nav: 'casal' },
  jogos: { container: 'games-view', heading: 'games-title', label: 'Casal / Jogos a dois', title: 'Jogos a dois', nav: 'casal' },
  mercado: { container: 'market-view', heading: 'market-title', label: 'Casal / Mercado', title: 'Listas de mercado', nav: 'casal' },
  afazeres: { container: 'chores-view', heading: 'chores-title', label: 'Casal / Afazeres da casa', title: 'Afazeres da casa', nav: 'casal' },
  cozinhar: { container: 'cooking-view', heading: 'cooking-title', label: 'Casal / Cozinhar a dois', title: 'Cozinhar a dois', nav: 'casal' },
  'casal-fit': { container: 'fit-view', heading: 'fit-title', label: 'Casal / Cozinhar a dois / Casal Fit', title: 'Casal Fit', nav: 'casal' },
  cuidado: { container: 'care-view', heading: 'emergency-title', label: 'Casal / Cuidando de nós', title: 'Cuidando de nós', nav: 'casal' }
};

const householdSections = { 'despesas-da-casa': 'shared-title', 'despesas-fixas': 'fixed-title' };

function focusHouseholdSection() {
  const section = householdSections[location.hash.slice(1)];
  if (!section) return false;
  const heading = get(get('household-board').hidden ? 'household-gate-title' : section);
  heading.tabIndex = -1;
  heading.scrollIntoView({ block: 'start' });
  heading.focus({ preventScroll: true });
  return true;
}

function showView(focusHeading = false) {
  const route = window.location.hash.slice(1);
  const current = Object.hasOwn(householdSections, route) ? 'casal' : Object.hasOwn(views, route) ? route : 'login';
  const view = views[current];
  for (const item of Object.values(views)) get(item.container).hidden = item !== view;
  document.body.classList.toggle('auth-route', current === 'login');
  get('period-control').hidden = current !== 'inicio';
  get('workspace-label').textContent = view.label;
  document.title = 'Stellardo · ' + view.title;
  for (const link of navViews) {
    const active = link.dataset.view === (view.nav ?? current);
    link.classList.toggle('current', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (!focusHouseholdSection() && focusHeading) {
    window.scrollTo({ top: 0 });
    const heading = get(view.heading);
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}

window.addEventListener('hashchange', () => showView(true));
showView();

let people = { eduardo: 'Primeira conta', stella: 'Segunda conta' };

const brl = cents => money.format(cents / 100);
const householdPeriod = get('household-period');
const householdToday = new Date();
const householdCurrentMonth = householdToday.getFullYear() + '-' + String(householdToday.getMonth() + 1).padStart(2, '0');
const householdMonthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
householdPeriod.value = period.value = householdCurrentMonth;
let liveHousehold;
const monthForCouple = () => householdPeriod.value;
const monthLabel = month => householdMonthFormat.format(new Date(month + '-01T00:00:00Z'));
const signedForEduardo = (person, amount) => person === 'eduardo' ? amount : -amount;
let couple = { expenses: [], transfers: [], fixed: [] };

function summarizeCouple(month) {
  const expenses = couple.expenses.filter(expense => expense.month === month);
  const transfers = couple.transfers.filter(transfer => transfer.month === month);
  let total = 0;
  let paidEduardo = 0;
  let shareEduardo = 0;
  for (const expense of expenses) {
    total += expense.amount;
    if (expense.payer === 'eduardo') paidEduardo += expense.amount;
    shareEduardo += Math.round(expense.amount * expense.share / 100);
  }
  const repaid = transfers.reduce((sum, transfer) => sum + signedForEduardo(transfer.payer, transfer.amount), 0);
  return { expenses, transfers, total, paidEduardo, outstanding: paidEduardo - shareEduardo + repaid };
}

function renderCouple() {
  const { expenses, transfers, total, paidEduardo, outstanding } = summarizeCouple(monthForCouple());
  get('shared-total').textContent = brl(total);
  get('paid-eduardo').textContent = brl(paidEduardo);
  get('paid-stella').textContent = brl(total - paidEduardo);
  get('transfer-amount').textContent = brl(Math.abs(outstanding));
  get('transfer-direction').textContent = outstanding === 0
    ? 'Contas equilibradas neste mês'
    : outstanding > 0 ? people.stella + ' → ' + people.eduardo : people.eduardo + ' → ' + people.stella;
  get('settle-transfer').hidden = outstanding === 0;
  get('transfer-records').hidden = transfers.length === 0;
  get('transfer-records').textContent = transfers.map(transfer =>
    people[transfer.payer] + ' repassou ' + brl(transfer.amount)
  ).join(' · ');
  get('shared-empty').hidden = expenses.length > 0;

  const rows = expenses.map(expense => {
    const fragment = get('expense-row').content.cloneNode(true);
    fragment.querySelector('[data-expense-name]').textContent = expense.description;
    const split = expense.share === 50 ? '50/50' : people.eduardo + ' ' + expense.share + '% · ' + people.stella + ' ' + (100 - expense.share) + '%';
    fragment.querySelector('[data-expense-info]').textContent = people[expense.payer] + ' pagou · ' + split;
    fragment.querySelector('[data-expense-value]').textContent = brl(expense.amount);
    fragment.querySelector('button').addEventListener('click', () => openExpense(expense));
    return fragment;
  });
  get('shared-expenses').replaceChildren(...rows);
  renderFixed();
}

function renderFixed() {
  const fixed = couple.fixed ?? [];
  const rows = fixed.map(template => {
    const row = document.createElement('li');
    const content = document.createElement('div');
    const name = document.createElement('strong');
    const detail = document.createElement('p');
    const actions = document.createElement('div');
    actions.className = 'fixed-buttons';
    name.textContent = template.description;
    const [year, month] = monthForCouple().split('-').map(Number);
    const due = Math.min(template.dueDay, new Date(Date.UTC(year, month, 0)).getUTCDate());
    const paid = couple.expenses.some(item => item.month === monthForCouple() && item.fixedId === template.id);
    detail.className = 'muted';
    detail.textContent = brl(template.amount) + ' por mês · Vence dia ' + due + (template.active ? '' : ' · Pausada');
    content.append(name, detail);
    const control = (label, action) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'text-button';
      button.textContent = label;
      button.setAttribute('aria-label', label + ' · ' + template.description);
      button.addEventListener('click', action);
      actions.append(button);
      return button;
    };
    control('Editar', () => openExpense(template, 'fixed'));
    if (template.active) control(paid ? 'Registrada neste mês' : 'Registrar pagamento', () => openExpense(template, 'payment')).disabled = paid;
    control(template.active ? 'Pausar' : 'Reativar', async event => {
      event.currentTarget.disabled = true;
      try {
        await commitCouple('Despesa fixa atualizada.', { type: 'fixed-status', id: template.id, version: template.version, active: !template.active });
      } catch (error) { get('fixed-status').textContent = error.message; renderFixed(); }
    });
    row.className = 'fixed-row';
    row.append(content, actions);
    return row;
  });
  get('fixed-empty').hidden = rows.length > 0;
  get('fixed-list').replaceChildren(...rows);
}

function parseAmount(input) {
  const value = input.trim();
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value)) return 0;
  const [reais, centavos = ''] = value.replaceAll('.', '').split(',');
  return Number(reais) * 100 + Number(centavos.padEnd(2, '0'));
}

const expenseDialog = get('expense-dialog');
const expenseForm = get('expense-form');
const expenseFields = expenseForm.elements;
let activeExpense;
let expenseMode = 'expense';
let fixedPayment;

function updateSplit() {
  const custom = expenseFields.split.value === 'custom';
  get('custom-split').hidden = !custom;
  expenseFields.share.disabled = !custom;
  get('stella-share').value = expenseFields.share.validity.valid
    ? (100 - expenseFields.share.valueAsNumber) + '%'
    : '—';
}

function openExpense(expense, mode = 'expense') {
  if (!liveHousehold) return;
  expenseMode = mode;
  fixedPayment = mode === 'payment' ? expense : undefined;
  activeExpense = mode === 'payment' ? undefined : expense;
  expenseForm.reset();
  get('expense-feedback').textContent = '';
  get('expense-title').textContent = mode === 'fixed' ? (expense ? 'Editar despesa fixa' : 'Nova despesa fixa')
    : mode === 'payment' ? 'Registrar pagamento da despesa fixa' : expense ? 'Editar despesa' : 'Nova despesa';
  get('expense-period').textContent = mode === 'fixed' ? 'Valor mensal previsto' : monthLabel(monthForCouple());
  get('fixed-due-wrap').hidden = expenseFields.dueDay.disabled = mode !== 'fixed';
  get('expense-payer-label').textContent = mode === 'fixed' ? 'Quem costuma pagar?' : 'Quem pagou?';
  expenseFields.payer.value = liveHousehold?.viewer ?? 'eduardo';
  if (expense) {
    expenseFields.description.value = expense.description;
    expenseFields.amount.value = brl(expense.amount).replace(/^R\$\s*/, '');
    expenseFields.payer.value = expense.payer;
    expenseFields.split.value = expense.share === 50 ? 'equal' : 'custom';
    expenseFields.share.value = expense.share;
    if (mode === 'fixed') expenseFields.dueDay.value = expense.dueDay;
  }
  updateSplit();
  expenseDialog.showModal();
  expenseFields.description.focus();
}

async function commitCouple(message, action) {
  if (!liveHousehold) throw new Error('Vinculem as contas antes de salvar.');
  await liveHousehold.save(action);
  get('couple-status').textContent = message;
}

get('new-expense').addEventListener('click', () => openExpense());
get('new-fixed').addEventListener('click', () => openExpense(undefined, 'fixed'));
get('close-expense').addEventListener('click', () => expenseDialog.close());
expenseFields.split.addEventListener('change', updateSplit);
expenseFields.share.addEventListener('input', updateSplit);
expenseForm.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = expenseForm.querySelector('[type=submit]');
  if (submit.disabled) return;
  const description = expenseFields.description.value.trim();
  const amount = parseAmount(expenseFields.amount.value);
  if (!description || !Number.isSafeInteger(amount) || amount <= 0 || amount > 99_999_999) {
    get('expense-feedback').textContent = 'Informe um nome e um valor entre R$ 0,01 e R$ 999.999,99.';
    (description ? expenseFields.amount : expenseFields.description).focus();
    return;
  }
  const expense = {
    id: activeExpense?.id ?? newId(),
    month: activeExpense?.month ?? monthForCouple(),
    description,
    amount,
    payer: expenseFields.payer.value,
    share: expenseFields.split.value === 'equal' ? 50 : expenseFields.share.valueAsNumber
  };
  submit.disabled = true;
  try {
    await commitCouple(expenseMode === 'fixed' ? 'Despesa fixa salva.' : 'Despesa salva.', {
      ...expense, id: activeExpense?.id, version: activeExpense?.version, type: expenseMode === 'fixed' ? 'fixed' : 'expense',
      dueDay: expenseFields.dueDay.valueAsNumber, fixedId: fixedPayment?.id
    });
    if (expenseDialog.open) expenseDialog.close();
  } catch (error) {
    get('expense-feedback').textContent = error.message;
  } finally { submit.disabled = false; }
});

const transferDialog = get('transfer-dialog');
const transferForm = get('transfer-form');
const transferAmount = transferForm.elements.amount;

get('settle-transfer').addEventListener('click', () => {
  const { outstanding } = summarizeCouple(monthForCouple());
  get('transfer-confirmation').textContent = get('transfer-direction').textContent
    + ' · ' + monthLabel(monthForCouple()).toLowerCase() + '. Total pendente de ' + brl(Math.abs(outstanding)) + '.';
  get('transfer-feedback').textContent = 'Registre um valor que vocês já acertaram.';
  transferAmount.value = brl(Math.abs(outstanding)).replace(/^R\$\s*/, '');
  transferDialog.showModal();
  transferAmount.focus();
});
get('close-transfer').addEventListener('click', () => transferDialog.close());
transferForm.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = transferForm.querySelector('[type=submit]');
  if (submit.disabled) return;
  const { outstanding } = summarizeCouple(monthForCouple());
  const amount = parseAmount(transferAmount.value);
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > Math.abs(outstanding)) {
    get('transfer-feedback').textContent = 'Informe um valor maior que zero e de até ' + brl(Math.abs(outstanding)) + '.';
    transferAmount.focus();
    return;
  }
  const transfer = { month: monthForCouple(), payer: outstanding > 0 ? 'stella' : 'eduardo', amount };
  submit.disabled = true;
  try {
    await commitCouple('Repasse registrado.', { ...transfer, type: 'settlement' });
    if (transferDialog.open) transferDialog.close();
    if (get('settle-transfer').hidden) get('new-expense').focus({ preventScroll: true });
  } catch (error) {
    get('transfer-feedback').textContent = error.message;
  } finally { submit.disabled = false; }
});

householdPeriod.addEventListener('change', () => {
  if (!householdPeriod.validity.valid) householdPeriod.value = householdCurrentMonth;
  renderCouple();
});
window.addEventListener('stellardo-household', event => {
  const wasLinked = Boolean(liveHousehold);
  liveHousehold = event.detail;
  if (wasLinked !== Boolean(liveHousehold)) {
    if (expenseDialog.open) expenseDialog.close();
    if (transferDialog.open) transferDialog.close();
  }
  document.body.classList.toggle('linked-household', Boolean(liveHousehold));
  get('household-period-wrap').hidden = !liveHousehold;
  get('household-avatars').hidden = get('household-board').hidden = !liveHousehold;
  get('household-gate').hidden = Boolean(liveHousehold);
  const [first, second] = liveHousehold?.names ?? ['Primeira conta', 'Segunda conta'];
  people = { eduardo: first, stella: second };
  get('household-avatars').setAttribute('aria-label', first + ' e ' + second);
  for (const [key, name] of [['first', first], ['second', second]]) {
    get('household-avatar-' + key).textContent = [...name][0];
    get('household-paid-avatar-' + key).textContent = [...name][0];
    get('paid-' + key + '-label').textContent = name + ' pagou';
    get(key + '-share-label').textContent = name + ' (%)';
  }
  expenseFields.payer.options[0].text = first;
  expenseFields.payer.options[1].text = second;
  couple = liveHousehold?.household ?? { expenses: [], transfers: [], fixed: [] };
  renderCouple();
  if (wasLinked !== Boolean(liveHousehold)) focusHouseholdSection();
  if (recordBridge) {
    if (recordsView?.pairId && recordsView.pairId !== liveHousehold?.pairId) applyRecords(undefined);
    updateDashboard();
    void refreshRecords();
  }
});
renderCouple();

const goalDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const goalFilters = [...document.querySelectorAll('[data-goal-filter]')];
let goalsFilter = 'all';
let goals = [];

function formatGoalAmount(goal, amount) {
  return goal.kind === 'money' ? brl(amount) : amount + (amount === 1 ? ' etapa' : ' etapas');
}

function goalTotals(goal) {
  const totals = { eduardo: 0, stella: 0 };
  for (const entry of goal.entries) totals[entry.person] += entry.amount;
  return totals;
}

function renderGoals() {
  const visible = goals.filter(goal => goalsFilter === 'all' || goal.scope === goalsFilter);
  const cards = visible.map(goal => {
    const fragment = get('goal-card').content.cloneNode(true);
    const field = name => fragment.querySelector('[data-goal-' + name + ']');
    const totals = goalTotals(goal);
    const current = totals.eduardo + totals.stella;
    const complete = current >= goal.target;
    const percentage = complete ? 100 : Math.floor(current * 100 / goal.target);
    const isCouple = goal.scope === 'casal';
    const isMoney = goal.kind === 'money';
    const action = isMoney ? 'Registrar contribuição' : 'Registrar avanço';
    const card = fragment.querySelector('article');
    card.dataset.goalId = goal.id;
    if (isCouple) card.classList.add('objective-shared');
    else if (!isMoney) card.classList.add('objective-steps');
    field('scope').textContent = isCouple ? 'Em casal' : 'Individual';
    field('name').textContent = goal.title;
    field('date').textContent = goal.deadline ? 'Até ' + goalDate.format(new Date(goal.deadline + 'T00:00:00Z')) : 'Sem prazo definido';
    field('current').textContent = formatGoalAmount(goal, current);
    field('target').textContent = 'de ' + formatGoalAmount(goal, goal.target);
    field('progress').value = percentage;
    field('progress').setAttribute('aria-label', 'Progresso de ' + goal.title);
    field('percent').textContent = percentage + '%';
    field('people').hidden = !isCouple;
    field('eduardo').textContent = people.eduardo + ' · ' + formatGoalAmount(goal, totals.eduardo);
    field('stella').textContent = people.stella + ' · ' + formatGoalAmount(goal, totals.stella);
    field('edit').setAttribute('aria-label', 'Editar meta ' + goal.title);
    field('edit').addEventListener('click', () => openGoal(goal));
    field('record').textContent = action;
    field('record').setAttribute('aria-label', action + ' em ' + goal.title);
    field('record').hidden = complete;
    field('record').addEventListener('click', () => openGoalProgress(goal));
    field('complete').hidden = !complete;
    return fragment;
  });
  get('goal-cards').replaceChildren(...cards);
  get('goals-empty').hidden = visible.length !== 0;
}

function filterGoals(filter) {
  goalsFilter = filter;
  for (const button of goalFilters) button.setAttribute('aria-pressed', String(button.dataset.goalFilter === filter));
  renderGoals();
}

for (const button of goalFilters) {
  button.addEventListener('click', () => filterGoals(button.dataset.goalFilter));
}

async function saveGoals(next, goal) {
  const kind = goal.scope === 'casal' ? 'coupleGoals' : 'personalGoals';
  await saveRecord(kind, next.filter(item => item.scope === goal.scope));
}

function goalInputAmount(input, kind) {
  const value = input.trim();
  if (kind === 'steps') return /^\d+$/.test(value) && Number(value) <= 10000 ? Number(value) : 0;
  const amount = parseAmount(value);
  return Number.isSafeInteger(amount) && amount <= 99_999_999 ? amount : 0;
}

const goalDialog = get('goal-dialog');
const goalForm = get('goal-form');
const goalFields = goalForm.elements;
let editingGoalId = null;

function updateGoalKind() {
  const isMoney = goalFields.kind.value === 'money';
  get('goal-amount-label').textContent = isMoney ? 'Valor da meta (R$)' : 'Total de etapas';
  goalFields.target.inputMode = isMoney ? 'decimal' : 'numeric';
  goalFields.target.placeholder = isMoney ? '0,00' : 'Ex.: 12';
}

function openGoal(goal) {
  if (!recordsView) return;
  editingGoalId = goal?.id ?? null;
  goalForm.reset();
  get('goal-form-title').textContent = goal ? 'Editar meta' : 'Nova meta';
  get('goal-form-feedback').textContent = '';
  goalFields.scope.disabled = Boolean(goal);
  goalFields.scope.options[1].disabled = !recordsView.pairId;
  goalFields.kind.disabled = Boolean(goal);
  if (goal) {
    goalFields.title.value = goal.title;
    goalFields.scope.value = goal.scope;
    goalFields.kind.value = goal.kind;
    goalFields.target.value = goal.kind === 'money' ? brl(goal.target).replace(/^R\$\s*/, '') : goal.target;
    goalFields.deadline.value = goal.deadline;
  } else if (goalsFilter !== 'all' && (goalsFilter !== 'casal' || recordsView.pairId)) {
    goalFields.scope.value = goalsFilter;
  }
  updateGoalKind();
  goalDialog.showModal();
  goalFields.title.focus();
}

get('new-goal').addEventListener('click', () => openGoal());
get('close-goal').addEventListener('click', () => goalDialog.close());
goalFields.kind.addEventListener('change', () => {
  goalFields.target.value = '';
  updateGoalKind();
});
goalForm.addEventListener('submit', async event => {
  event.preventDefault();
  const previous = goals.find(goal => goal.id === editingGoalId);
  const title = goalFields.title.value.trim();
  const kind = previous?.kind ?? goalFields.kind.value;
  const target = goalInputAmount(goalFields.target.value, kind);
  if (!title || !target) {
    get('goal-form-feedback').textContent = !title ? 'Dê um nome à meta.'
      : kind === 'money' ? 'Informe um valor entre R$ 0,01 e R$ 999.999,99.' : 'Informe um total entre 1 e 10.000 etapas.';
    (title ? goalFields.target : goalFields.title).focus();
    return;
  }
  const goal = {
    id: previous?.id ?? newId(),
    title,
    scope: previous?.scope ?? goalFields.scope.value,
    kind,
    target,
    deadline: goalFields.deadline.value,
    entries: previous?.entries ?? []
  };
  try {
    await saveGoals(previous ? goals.map(item => item.id === goal.id ? goal : item) : [goal, ...goals], goal);
    goalDialog.close();
    filterGoals(goalsFilter === 'all' ? 'all' : goal.scope);
    focusGoal(goal.id);
  } catch (error) { get('goal-form-feedback').textContent = error.message; }
});

function focusGoal(id) {
  const card = [...get('goal-cards').children].find(item => item.dataset.goalId === id);
  card?.querySelector('[data-goal-edit]').focus();
}

const progressDialog = get('goal-progress-dialog');
const progressForm = get('goal-progress-form');
const progressFields = progressForm.elements;
let progressGoalId = null;

function openGoalProgress(goal) {
  progressGoalId = goal.id;
  progressForm.reset();
  const isMoney = goal.kind === 'money';
  const isCouple = goal.scope === 'casal';
  get('goal-progress-title').textContent = isMoney ? 'Registrar contribuição' : 'Registrar avanço';
  get('goal-progress-context').textContent = goal.title;
  get('goal-progress-amount-label').textContent = isMoney ? 'Valor guardado (R$)' : 'Etapas concluídas';
  get('goal-progress-feedback').textContent = '';
  get('goal-progress-person').hidden = !isCouple;
  progressFields.person.disabled = !isCouple;
  progressFields.person.options[0].text = people.eduardo;
  progressFields.person.options[1].text = people.stella;
  progressFields.person.value = liveHousehold?.viewer ?? 'eduardo';
  progressFields.amount.inputMode = isMoney ? 'decimal' : 'numeric';
  progressFields.amount.placeholder = isMoney ? '0,00' : 'Ex.: 1';
  progressDialog.showModal();
  progressFields.amount.focus();
}

get('close-goal-progress').addEventListener('click', () => progressDialog.close());
progressForm.addEventListener('submit', async event => {
  event.preventDefault();
  const goal = goals.find(item => item.id === progressGoalId);
  const amount = goal ? goalInputAmount(progressFields.amount.value, goal.kind) : 0;
  if (!amount) {
    get('goal-progress-feedback').textContent = goal?.kind === 'steps'
      ? 'Informe de 1 a 10.000 etapas.' : 'Informe um valor entre R$ 0,01 e R$ 999.999,99.';
    progressFields.amount.focus();
    return;
  }
  const person = goal.scope === 'casal' ? progressFields.person.value : 'eduardo';
  const updated = { ...goal, entries: [...goal.entries, { person, amount }] };
  try {
    await saveGoals(goals.map(item => item.id === goal.id ? updated : item), goal);
    progressDialog.close();
    focusGoal(goal.id);
  } catch (error) { get('goal-progress-feedback').textContent = error.message; }
});
renderGoals();

for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => get(button.dataset.close).close());
}

const dayMs = 24 * 60 * 60 * 1000;
const shortDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dateDialog = get('date-dialog');
const dateForm = get('special-date-form');
const dateFields = dateForm.elements;
const isoDate = date => new Date(date).toISOString().slice(0, 10);
const utcDay = date => Date.parse(date + 'T00:00:00Z');
const today = () => {
  const local = new Date();
  return Date.UTC(local.getFullYear(), local.getMonth(), local.getDate());
};
let specialDates = [];
let editingDateId = null;
let lastDateRender = today();

function nextOccurrence(event, now) {
  const original = utcDay(event.date);
  if (!event.yearly || original >= now) return original;
  const year = new Date(now).getUTCFullYear();
  const [, month, day] = event.date.split('-').map(Number);
  // Observe a 29 February anniversary on the last day of February in other years.
  const inYear = value => Date.UTC(value, month - 1, Math.min(day, new Date(Date.UTC(value, month, 0)).getUTCDate()));
  return inYear(year) >= now ? inYear(year) : inYear(year + 1);
}

function renderDates() {
  const now = today();
  lastDateRender = now;
  const dates = specialDates.map(event => {
    const next = nextOccurrence(event, now);
    return { event, next, days: (next - now) / dayMs };
  }).sort((a, b) => Number(a.days < 0) - Number(b.days < 0) || a.next - b.next);
  const reminders = dates.filter(({ event, days }) => days >= 0 && days <= event.lead);
  const rows = dates.map(({ event, next, days }) => {
    const row = document.createElement('li');
    const button = document.createElement('button');
    const day = document.createElement('span');
    const title = document.createElement('strong');
    const details = document.createElement('small');
    const words = document.createElement('span');
    const badge = document.createElement('span');
    const when = days === 0 ? 'Hoje' : days === 1 ? 'Amanhã' : days > 1 ? 'Em ' + days + ' dias' : 'Já passou';
    button.type = 'button';
    button.className = 'date-row';
    button.addEventListener('click', () => openDate(event));
    day.className = 'date-chip';
    day.textContent = shortDate.format(new Date(next));
    title.textContent = event.name;
    const alert = event.lead === 0 ? 'Lembrete no dia' : 'Lembrete ' + event.lead + (event.lead === 1 ? ' dia antes' : ' dias antes');
    details.textContent = (event.yearly ? 'Todo ano · ' : '') + alert;
    words.className = 'date-description';
    words.append(title, details);
    badge.className = days >= 0 && days <= event.lead ? 'date-badge due' : 'date-badge';
    badge.textContent = when;
    button.append(day, words, badge);
    row.append(button);
    return row;
  });
  get('date-list').replaceChildren(...rows);
  get('dates-empty').hidden = dates.length !== 0;
  const route = window.location.hash;
  get('upcoming-notice').hidden = !reminders.length || (route !== '#casal' && route !== '#compartilhados');
  const nextReminder = reminders[0];
  if (nextReminder) {
    const when = nextReminder.days === 0 ? 'Hoje' : nextReminder.days === 1 ? 'Amanhã' : 'Daqui a ' + nextReminder.days + ' dias';
    get('upcoming-notice-text').textContent = when + ' · ' + nextReminder.event.name;
  }
}

function openDate(event) {
  editingDateId = event?.id ?? null;
  dateForm.reset();
  get('date-form-title').textContent = event ? 'Editar data especial' : 'Nova data especial';
  get('date-feedback').textContent = '';
  if (event) {
    dateFields.name.value = event.name;
    dateFields.date.value = event.date;
    dateFields.yearly.checked = event.yearly;
    dateFields.lead.value = event.lead;
  } else {
    dateFields.date.value = isoDate(today());
  }
  dateDialog.showModal();
  dateFields.name.focus();
}

get('new-date').addEventListener('click', () => openDate());
dateForm.addEventListener('submit', async event => {
  event.preventDefault();
  const name = dateFields.name.value.trim();
  if (!name) {
    get('date-feedback').textContent = 'Dê um nome à data especial.';
    dateFields.name.focus();
    return;
  }
  const item = { id: editingDateId ?? newId(), name, date: dateFields.date.value, yearly: dateFields.yearly.checked, lead: Number(dateFields.lead.value) };
  const next = editingDateId ? specialDates.map(old => old.id === item.id ? item : old) : [...specialDates, item];
  try {
    await saveRecord('dates', next);
    dateDialog.close();
    get('dates-status').textContent = 'Data salva.';
    get('new-date').focus();
  } catch (error) { get('date-feedback').textContent = error.message; }
});

window.addEventListener('hashchange', renderDates);
function refreshCalendar() {
  if (lastDateRender !== today()) renderDates();
}
document.addEventListener('visibilitychange', refreshCalendar);
window.setInterval(refreshCalendar, 60_000);
renderDates();

const careDialog = get('care-dialog');
const careForm = get('care-form');
const careFields = ['blood', 'allergies', 'medication', 'contact'];
const careNames = ['Tipo sanguíneo', 'Alergias', 'Medicamentos em uso', 'Contato de emergência'];
function renderCare() {
  const own = recordsView?.records.care.value;
  for (const field of careFields) get('care-' + field).textContent = own?.[field] || 'A preencher';
  get('edit-care').disabled = !own;
  const control = get('care-share');
  control.disabled = !recordsView?.pairId;
  control.checked = Boolean(own?.shared);
  get('care-state').textContent = !own ? 'Entre para preencher sua ficha.' : own.shared ? 'Sua ficha está compartilhada.' : 'Sua ficha está privada.';
  get('partner-emergency').textContent = recordsView?.partner ? 'Ficha de ' + recordsView.partner : 'Ficha da outra pessoa';
  const other = recordsView?.partnerCare;
  const list = get('partner-care-data');
  list.hidden = !other;
  get('partner-care-status').textContent = other ? '' : 'A ficha aparece aqui quando a outra conta autorizar.';
  list.replaceChildren(...(other ? careFields.flatMap((field, index) => {
    const row = document.createElement('div');
    const label = document.createElement('dt');
    const value = document.createElement('dd');
    label.textContent = careNames[index];
    value.textContent = other[field] || 'A preencher';
    row.append(label, value);
    return [row];
  }) : []));
}
get('edit-care').addEventListener('click', () => {
  const currentCare = recordsView?.records.care.value;
  if (!currentCare) return;
  for (const field of careFields) careForm.elements[field].value = currentCare[field];
  get('care-form-feedback').textContent = '';
  careDialog.showModal();
});
careForm.addEventListener('submit', async event => {
  event.preventDefault();
  const value = Object.fromEntries(careFields.map(key => [key, careForm.elements[key].value.trim()]));
  try {
    await saveRecord('care', { ...value, shared: recordsView.records.care.value.shared });
    careDialog.close();
  } catch (error) { get('care-form-feedback').textContent = error.message; }
});
get('care-share').addEventListener('change', async event => {
  try { await saveRecord('care', { ...recordsView.records.care.value, shared: event.target.checked }); }
  catch (error) { renderCare(); get('care-state').textContent = error.message; }
});

const marketPicker = get('market-list-picker');
const marketAdd = get('market-item-form');
const marketListDialog = get('market-list-dialog');
const marketListForm = get('market-list-form');
const marketEditDialog = get('market-edit-dialog');
const marketEditForm = get('market-edit-form');
const marketFilters = [...document.querySelectorAll('[data-market-filter]')];
let market = { selected: null, lists: [] };
let marketFilter = 'all';
let editingMarketListId;
let marketEdit;
let marketRemoval;

function marketList() {
  return market.lists.find(list => list.id === market.selected) ?? market.lists[0];
}

async function saveMarket(next, message = '') {
  try {
    await saveRecord('market', next.lists);
    market.selected = next.selected;
    get('market-status').textContent = message;
    renderMarket();
    return true;
  } catch (error) {
    renderMarket();
    get('market-status').textContent = error.message;
    return false;
  }
}

function replaceMarketItems(id, items, message) {
  const lists = market.lists.map(list => list.id === id ? { ...list, items } : list);
  return saveMarket({ ...market, lists }, message);
}

function focusMarketItem(id, control) {
  const row = [...get('market-items').children].find(item => item.dataset.itemId === id);
  const target = row?.querySelector(control) ?? marketAdd.elements.name;
  target.focus();
}

function marketRow(item, list) {
  const row = document.createElement('li');
  const label = document.createElement('label');
  const check = document.createElement('input');
  const words = document.createElement('span');
  const name = document.createElement('strong');
  const quantity = document.createElement('small');
  const edit = document.createElement('button');
  row.dataset.itemId = item.id;
  row.classList.toggle('purchased', item.done);
  check.type = 'checkbox';
  check.checked = item.done;
  check.setAttribute('aria-label', item.name + (item.quantity ? ', ' + item.quantity : '') + ', comprado');
  check.addEventListener('change', async () => {
    const items = list.items.map(other => other.id === item.id ? { ...other, done: check.checked } : other);
    await replaceMarketItems(list.id, items, item.name + (check.checked ? ' marcado como comprado.' : ' voltou aos pendentes.'));
    focusMarketItem(item.id, 'input');
  });
  name.textContent = item.name;
  quantity.textContent = item.quantity;
  quantity.hidden = !item.quantity;
  words.append(name, quantity);
  label.append(check, words);
  edit.className = 'text-button';
  edit.type = 'button';
  edit.textContent = 'Editar';
  edit.setAttribute('aria-label', 'Editar item ' + item.name);
  edit.addEventListener('click', () => openMarketItem(list, item));
  row.append(label, edit);
  return row;
}

function renderMarket() {
  const list = marketList();
  const linked = Boolean(recordsView?.pairId);
  get('new-market-list').disabled = !linked;
  get('market-access').textContent = linked ? 'Lista sincronizada com a outra conta.' : 'Vinculem suas contas em Compartilhados para criar listas.';
  get('rename-market-list').disabled = !list;
  marketPicker.disabled = !list;
  marketAdd.hidden = !list;
  if (!list) {
    marketPicker.replaceChildren();
    get('market-list-title').textContent = 'Nenhuma lista cadastrada';
    get('market-count').textContent = '';
    get('market-items').replaceChildren();
    get('market-empty').hidden = true;
    get('uncheck-market-items').hidden = true;
    get('market-removal').hidden = true;
    return;
  }
  const visible = list.items.filter(item => marketFilter === 'all' || (marketFilter === 'done' ? item.done : !item.done));
  const bought = list.items.filter(item => item.done).length;
  marketPicker.replaceChildren(...market.lists.map(other => new Option(other.name, other.id, false, other.id === list.id)));
  get('market-list-title').textContent = list.name;
  get('market-count').textContent = bought + ' de ' + list.items.length + ' itens comprados';
  get('uncheck-market-items').hidden = bought === 0;
  for (const button of marketFilters) button.setAttribute('aria-pressed', String(button.dataset.marketFilter === marketFilter));
  get('market-items').replaceChildren(...visible.map(item => marketRow(item, list)));
  get('market-empty').hidden = visible.length > 0;
  get('market-empty').textContent = marketFilter === 'done' ? 'Nenhum item comprado.' :
    marketFilter === 'pending' ? 'Nenhum item pendente.' : 'Adicione o primeiro item da lista.';
  get('market-removal').hidden = marketRemoval?.listId !== list.id;
  get('market-removal-text').textContent = marketRemoval ? marketRemoval.item.name + ' removido da lista.' : '';
}

marketPicker.addEventListener('change', () => {
  marketFilter = 'all';
  market.selected = marketPicker.value;
  renderMarket();
});
for (const button of marketFilters) {
  button.addEventListener('click', () => {
    marketFilter = button.dataset.marketFilter;
    renderMarket();
  });
}

marketAdd.addEventListener('submit', async event => {
  event.preventDefault();
  const name = marketAdd.elements.name.value.trim();
  if (!name) {
    marketAdd.elements.name.focus();
    get('market-status').textContent = 'Informe o nome do item.';
    return;
  }
  const list = marketList();
  const item = { id: newId(), name, quantity: marketAdd.elements.quantity.value.trim(), done: false };
  if (marketFilter === 'done') marketFilter = 'pending';
  if (!await replaceMarketItems(list.id, [item, ...list.items], 'Item adicionado.')) return;
  marketAdd.reset();
  marketAdd.elements.name.focus();
});
get('uncheck-market-items').addEventListener('click', () => {
  const list = marketList();
  if (marketFilter === 'done') marketFilter = 'all';
  replaceMarketItems(list.id, list.items.map(item => ({ ...item, done: false })), 'Itens desmarcados para a próxima compra.');
  marketAdd.elements.name.focus();
});

function openMarketList(list) {
  editingMarketListId = list?.id ?? null;
  marketListForm.reset();
  marketListForm.elements.name.value = list?.name ?? '';
  get('market-list-feedback').textContent = '';
  get('market-list-dialog-title').textContent = list ? 'Renomear lista' : 'Nova lista';
  marketListDialog.showModal();
  marketListForm.elements.name.focus();
}

get('new-market-list').addEventListener('click', () => openMarketList());
get('rename-market-list').addEventListener('click', () => openMarketList(marketList()));
marketListForm.addEventListener('submit', async event => {
  event.preventDefault();
  const name = marketListForm.elements.name.value.trim();
  if (!name) {
    get('market-list-feedback').textContent = 'Informe o nome da lista.';
    marketListForm.elements.name.focus();
    return;
  }
  const existing = market.lists.find(list => list.id === editingMarketListId);
  const list = existing ? { ...existing, name } : { id: newId(), name, items: [] };
  const lists = existing ? market.lists.map(other => other.id === list.id ? list : other) : [...market.lists, list];
  marketFilter = 'all';
  if (!await saveMarket({ selected: list.id, lists }, existing ? 'Lista renomeada.' : 'Lista criada.')) {
    get('market-list-feedback').textContent = get('market-status').textContent;
    return;
  }
  marketListDialog.close();
  marketAdd.elements.name.focus();
});

function openMarketItem(list, item) {
  marketEdit = { listId: list.id, itemId: item.id };
  marketEditForm.elements.name.value = item.name;
  marketEditForm.elements.quantity.value = item.quantity;
  get('market-edit-feedback').textContent = '';
  marketEditDialog.showModal();
  marketEditForm.elements.name.focus();
}

marketEditForm.addEventListener('submit', async event => {
  event.preventDefault();
  const name = marketEditForm.elements.name.value.trim();
  if (!name) {
    get('market-edit-feedback').textContent = 'Informe o nome do item.';
    marketEditForm.elements.name.focus();
    return;
  }
  const list = market.lists.find(other => other.id === marketEdit.listId);
  const items = list.items.map(item => item.id === marketEdit.itemId
    ? { ...item, name, quantity: marketEditForm.elements.quantity.value.trim() } : item);
  if (!await replaceMarketItems(list.id, items, 'Item atualizado.')) {
    get('market-edit-feedback').textContent = get('market-status').textContent;
    return;
  }
  marketEditDialog.close();
  focusMarketItem(marketEdit.itemId, 'button');
});
get('remove-market-item').addEventListener('click', () => {
  const list = market.lists.find(other => other.id === marketEdit.listId);
  const index = list.items.findIndex(item => item.id === marketEdit.itemId);
  marketEditDialog.close();
  if (index < 0) return;
  marketRemoval = { listId: list.id, item: list.items[index], index };
  replaceMarketItems(list.id, list.items.filter(item => item.id !== marketEdit.itemId), 'Item removido.');
  get('undo-market-removal').focus();
});
get('undo-market-removal').addEventListener('click', () => {
  const { listId, item, index } = marketRemoval;
  const list = market.lists.find(other => other.id === listId);
  const items = [...list.items];
  items.splice(index, 0, item);
  marketRemoval = null;
  replaceMarketItems(listId, items, 'Item restaurado.');
  focusMarketItem(item.id, 'button');
});

let recordsView;
let recordsBusy = false;
let recordsRequest = 0;
let recordsLoading = false;

function applyRecords(view) {
  const differentPair = recordsView?.pairId !== view?.pairId;
  recordsView = view;
  goals = [...(view?.records.personalGoals.value ?? []), ...(view?.records.coupleGoals.value ?? [])];
  specialDates = view?.records.dates.value ?? [];
  market = { selected: differentPair ? null : market.selected, lists: view?.records.market.value ?? [] };
  if (differentPair) marketRemoval = null;
  get('new-goal').disabled = !view;
  get('new-date').disabled = !view?.pairId;
  get('goals-empty').textContent = view ? 'Nenhuma meta neste filtro. Use “Nova meta” para criar a primeira.' : 'Entre na sua conta para cadastrar uma meta.';
  get('dates-empty').textContent = view?.pairId ? 'Cadastrem a primeira data de vocês.' : 'Vinculem as contas em Compartilhados para cadastrar datas.';
  renderGoals();
  renderDates();
  renderMarket();
  renderCare();
  updateDashboard();
}

async function refreshRecords(force = false) {
  const connection = recordBridge;
  if (!connection || recordsBusy || recordsLoading || (!force && document.querySelector('dialog[open]'))) return;
  const number = ++recordsRequest;
  recordsLoading = true;
  try {
    const next = await connection.request('records');
    if (number === recordsRequest && JSON.stringify(next) !== JSON.stringify(recordsView)) applyRecords(next);
  } catch (error) {
    if (number !== recordsRequest) return;
    if ([401, 409].includes(error.status)) {
      applyRecords(undefined);
      void connection.resession();
    }
    const fields = { '#metas': 'goals-status', '#datas': 'dates-status', '#mercado': 'market-status', '#cuidado': 'care-state' };
    if (fields[location.hash]) get(fields[location.hash]).textContent = error.message;
  } finally {
    if (number === recordsRequest) recordsLoading = false;
  }
}

async function saveRecord(kind, value) {
  if (!recordBridge || !recordsView) throw new Error('Entre na sua conta e reabra a tela.');
  if (recordsBusy) throw new Error('Aguarde o registro anterior terminar.');
  const number = ++recordsRequest;
  recordsLoading = false;
  recordsBusy = true;
  try {
    const response = await recordBridge.request('records', { kind, value, pairId: recordsView.pairId, version: recordsView.records[kind].version });
    if (number !== recordsRequest) throw new Error('A conta ativa mudou.');
    applyRecords(response);
  } catch (error) {
    if (number === recordsRequest) {
      recordsBusy = false;
      if ([401, 409].includes(error.status)) await refreshRecords(true);
    }
    throw error;
  } finally {
    if (number === recordsRequest) recordsBusy = false;
  }
}

window.addEventListener('stellardo-account', event => {
  recordsRequest++;
  recordsBusy = recordsLoading = false;
  recordBridge = event.detail;
  dashboardWallet = undefined;
  for (const dialog of [goalDialog, progressDialog, dateDialog, careDialog, marketListDialog, marketEditDialog]) if (dialog.open) dialog.close();
  get('dashboard-greeting').textContent = event.detail ? 'Olá, ' + event.detail.name + '. Veja seus registros deste mês.' : 'Acompanhe o que vocês registram no Stellardo.';
  applyRecords(undefined);
  void refreshRecords();
});
window.addEventListener('stellardo-wallet', event => {
  dashboardWallet = event.detail;
  updateDashboard();
});
const recordRoutes = ['#inicio', '#casal', '#compartilhados', '#metas', '#mercado', '#datas', '#cuidado'];
function refreshActiveRecords() {
  if (!document.hidden && recordRoutes.includes(location.hash)) void refreshRecords();
}
window.addEventListener('hashchange', refreshActiveRecords);
document.addEventListener('visibilitychange', refreshActiveRecords);
setInterval(refreshActiveRecords, 4000);
applyRecords(undefined);
