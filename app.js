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

const data = {
  dezembro: {
    individual: { income: 3250, categories: [1050, 650, 390, 450], saved: 420, target: 1200 },
    casal: { income: 3400, categories: [1680, 740, 230, 280], saved: 960, target: 2400 }
  },
  novembro: {
    individual: { income: 3080, categories: [1050, 590, 410, 470], saved: 280, target: 1200 },
    casal: { income: 3100, categories: [1680, 690, 200, 250], saved: 720, target: 2400 }
  }
};
const categoryNames = ['Moradia', 'Alimentação', 'Transporte', 'Outros'];
const chartColors = ['#9b79c9', '#e5a2bf', '#83afd4', '#a4cbba'];
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const roundedMoney = new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL', maximumFractionDigits: 0
});
const period = document.querySelector('#period');
const scopeButtons = [...document.querySelectorAll('[data-scope]')];
let scope = 'individual';

function updateDashboard() {
  const { income, categories, saved, target } = data[period.value][scope];
  const expenses = categories.reduce((total, amount) => total + amount, 0);
  const percentage = Math.round(saved / target * 100);
  const isCouple = scope === 'casal';

  document.querySelector('#income-label').textContent = isCouple ? 'Orçamento da casa' : 'Receitas';
  document.querySelector('#balance').textContent = money.format(income - expenses);
  document.querySelector('#income').textContent = money.format(income);
  document.querySelector('#expenses').textContent = money.format(expenses);
  document.querySelector('#chart-total').textContent = roundedMoney.format(expenses);
  document.querySelector('#goal-scope').textContent = isCouple ? 'Meta do casal' : 'Meta individual';
  document.querySelector('#goal-title').textContent = isCouple ? 'Mobiliar nossa casa' : 'Reserva de emergência';
  document.querySelector('#goal-saved').textContent = roundedMoney.format(saved);
  document.querySelector('#goal-target').textContent = 'de ' + roundedMoney.format(target);
  document.querySelector('#goal-progress').value = percentage;
  document.querySelector('#goal-caption').textContent = percentage + '% da meta alcançada';

  let start = 0;
  const segments = categories.map((amount, index) => {
    const end = start + amount / expenses * 100;
    const segment = chartColors[index] + ' ' + start + '% ' + end + '%';
    start = end;
    return segment;
  });
  document.querySelector('#ring').style.background = 'conic-gradient(' + segments.join(',') + ')';

  const rows = categories.map((amount, index) => {
    const row = document.createElement('li');
    const dot = document.createElement('span');
    const value = document.createElement('strong');
    dot.className = 'category-dot';
    dot.style.background = chartColors[index];
    value.textContent = roundedMoney.format(amount);
    row.append(dot, categoryNames[index], value);
    return row;
  });
  document.querySelector('#categories').replaceChildren(...rows);
}

for (const button of scopeButtons) {
  button.addEventListener('click', () => {
    scope = button.dataset.scope;
    for (const option of scopeButtons) option.setAttribute('aria-pressed', String(option === button));
    updateDashboard();
  });
}
period.addEventListener('change', updateDashboard);
updateDashboard();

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

function showView(focusHeading = false) {
  const route = window.location.hash.slice(1);
  const current = Object.hasOwn(views, route) ? route : 'inicio';
  const view = views[current];
  for (const item of Object.values(views)) get(item.container).hidden = item !== view;
  document.body.classList.toggle('auth-route', current === 'login');
  get('period-control').hidden = current !== 'inicio' && (current !== 'casal' || document.body.classList.contains('linked-household'));
  get('workspace-label').textContent = view.label;
  document.title = 'Stellardo · ' + view.title;
  for (const link of navViews) {
    const active = link.dataset.view === (view.nav ?? current);
    link.classList.toggle('current', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (focusHeading) {
    window.scrollTo({ top: 0 });
    const heading = get(view.heading);
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}

window.addEventListener('hashchange', () => showView(true));
showView();

const demoPeople = { eduardo: 'Eduardo', stella: 'Stella' };
let people = demoPeople;
const coupleStorageKey = 'stellardo.demonstracao.casal.v1';
const demoCouple = {
  expenses: [
    { id: 'd1', month: 'dezembro', description: 'Aluguel', amount: 168000, payer: 'eduardo', share: 50 },
    { id: 'd2', month: 'dezembro', description: 'Supermercado', amount: 42850, payer: 'stella', share: 50 },
    { id: 'd3', month: 'dezembro', description: 'Internet', amount: 11990, payer: 'eduardo', share: 50 },
    { id: 'd4', month: 'dezembro', description: 'Luz e água', amount: 24660, payer: 'stella', share: 50 },
    { id: 'n1', month: 'novembro', description: 'Aluguel', amount: 168000, payer: 'eduardo', share: 50 },
    { id: 'n2', month: 'novembro', description: 'Compras da casa', amount: 53490, payer: 'stella', share: 50 }
  ],
  transfers: []
};

function readCouple() {
  try {
    const saved = JSON.parse(localStorage.getItem(coupleStorageKey));
    if (Array.isArray(saved?.expenses) && Array.isArray(saved?.transfers)) return saved;
  } catch {
    // The demo still works when browser storage is unavailable.
  }
  return demoCouple;
}

function storeDemo(key, content) {
  try {
    localStorage.setItem(key, JSON.stringify(content));
    return true;
  } catch {
    return false;
  }
}

const brl = cents => money.format(cents / 100);
const householdPeriod = get('household-period');
const householdToday = new Date();
const householdCurrentMonth = householdToday.getFullYear() + '-' + String(householdToday.getMonth() + 1).padStart(2, '0');
const householdMonthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
householdPeriod.value = householdCurrentMonth;
let liveHousehold;
const monthForCouple = () => liveHousehold ? householdPeriod.value : period.value;
const monthLabel = month => liveHousehold ? householdMonthFormat.format(new Date(month + '-01T00:00:00Z'))
  : [...period.options].find(option => option.value === month).textContent;
const signedForEduardo = (person, amount) => person === 'eduardo' ? amount : -amount;
let couple = readCouple();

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
    : liveHousehold ? (outstanding > 0 ? people.stella + ' → ' + people.eduardo : people.eduardo + ' → ' + people.stella)
      : outstanding > 0 ? 'Da Stella para o Eduardo' : 'Do Eduardo para a Stella';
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

function updateSplit() {
  const custom = expenseFields.split.value === 'custom';
  get('custom-split').hidden = !custom;
  expenseFields.share.disabled = !custom;
  get('stella-share').value = expenseFields.share.validity.valid
    ? (100 - expenseFields.share.valueAsNumber) + '%'
    : '—';
}

function openExpense(expense) {
  activeExpense = expense;
  expenseForm.reset();
  get('expense-feedback').textContent = '';
  get('expense-title').textContent = expense ? 'Editar despesa' : 'Nova despesa';
  get('expense-period').textContent = monthLabel(monthForCouple());
  expenseFields.payer.value = liveHousehold?.viewer ?? 'eduardo';
  if (expense) {
    expenseFields.description.value = expense.description;
    expenseFields.amount.value = brl(expense.amount).replace(/^R\$\s*/, '');
    expenseFields.payer.value = expense.payer;
    expenseFields.split.value = expense.share === 50 ? 'equal' : 'custom';
    expenseFields.share.value = expense.share;
  }
  updateSplit();
  expenseDialog.showModal();
  expenseFields.description.focus();
}

async function commitCouple(next, message, action) {
  if (liveHousehold) {
    await liveHousehold.save(action);
    get('couple-status').textContent = message;
    return;
  }
  couple = next;
  const saved = storeDemo(coupleStorageKey, next);
  renderCouple();
  get('couple-status').textContent = saved ? message : message + ' O navegador mantém esta alteração até a página ser recarregada.';
}

get('new-expense').addEventListener('click', () => openExpense());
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
  const expenses = activeExpense
    ? couple.expenses.map(item => item.id === expense.id ? expense : item)
    : [expense, ...couple.expenses];
  submit.disabled = true;
  try {
    await commitCouple({ ...couple, expenses }, 'Despesa salva.', {
      ...expense, id: activeExpense?.id, version: activeExpense?.version, type: 'expense'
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
    await commitCouple({ ...couple, transfers: [...couple.transfers, transfer] }, 'Repasse registrado.', { ...transfer, type: 'settlement' });
    if (transferDialog.open) transferDialog.close();
    if (get('settle-transfer').hidden) get('new-expense').focus({ preventScroll: true });
  } catch (error) {
    get('transfer-feedback').textContent = error.message;
  } finally { submit.disabled = false; }
});

period.addEventListener('change', renderCouple);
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
  if (location.hash === '#casal') get('period-control').hidden = Boolean(liveHousehold);
  const [first, second] = liveHousehold?.names ?? ['Eduardo', 'Stella'];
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
  get('household-caption').textContent = liveHousehold ? 'Visíveis às duas contas vinculadas' : 'Dados de demonstração · salvos neste navegador';
  couple = liveHousehold?.household ?? readCouple();
  renderCouple();
});
window.addEventListener('storage', event => {
  if (event.key !== coupleStorageKey || liveHousehold) return;
  couple = readCouple();
  renderCouple();
});
renderCouple();

const goalsKey = 'stellardo.demonstracao.metas.v1';
const initialGoals = [
  { id: 'g1', title: 'Reserva de emergência', scope: 'individual', kind: 'money', target: 120000, deadline: '2027-03-31',
    entries: [{ person: 'eduardo', amount: 42000 }] },
  { id: 'g2', title: 'Mobiliar nossa casa', scope: 'casal', kind: 'money', target: 240000, deadline: '2027-02-28',
    entries: [{ person: 'eduardo', amount: 54000 }, { person: 'stella', amount: 42000 }] },
  { id: 'g3', title: 'Criar uma rotina de caminhada', scope: 'individual', kind: 'steps', target: 12, deadline: '',
    entries: [{ person: 'eduardo', amount: 4 }] }
];
const goalDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const goalFilters = [...document.querySelectorAll('[data-goal-filter]')];
let goalsFilter = 'all';
let goals = readGoals();

function readGoals() {
  try {
    const saved = JSON.parse(localStorage.getItem(goalsKey));
    if (Array.isArray(saved)) return saved;
  } catch {
    // The demo can also run without browser storage.
  }
  return initialGoals;
}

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
    field('eduardo').textContent = 'Eduardo · ' + formatGoalAmount(goal, totals.eduardo);
    field('stella').textContent = 'Stella · ' + formatGoalAmount(goal, totals.stella);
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

function saveGoals(next, message) {
  goals = next;
  const saved = storeDemo(goalsKey, next);
  get('goals-status').textContent = saved ? message : message + ' O navegador mantém esta alteração até a página ser recarregada.';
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
  editingGoalId = goal?.id ?? null;
  goalForm.reset();
  get('goal-form-title').textContent = goal ? 'Editar meta' : 'Nova meta';
  get('goal-form-feedback').textContent = '';
  goalFields.scope.disabled = Boolean(goal);
  goalFields.kind.disabled = Boolean(goal);
  if (goal) {
    goalFields.title.value = goal.title;
    goalFields.scope.value = goal.scope;
    goalFields.kind.value = goal.kind;
    goalFields.target.value = goal.kind === 'money' ? brl(goal.target).replace(/^R\$\s*/, '') : goal.target;
    goalFields.deadline.value = goal.deadline;
  } else if (goalsFilter !== 'all') {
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
goalForm.addEventListener('submit', event => {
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
  goalDialog.close();
  saveGoals(previous ? goals.map(item => item.id === goal.id ? goal : item) : [goal, ...goals], 'Meta salva.');
  filterGoals(goalsFilter === 'all' ? 'all' : goal.scope);
  focusGoal(goal.id);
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
  progressFields.amount.inputMode = isMoney ? 'decimal' : 'numeric';
  progressFields.amount.placeholder = isMoney ? '0,00' : 'Ex.: 1';
  progressDialog.showModal();
  progressFields.amount.focus();
}

get('close-goal-progress').addEventListener('click', () => progressDialog.close());
progressForm.addEventListener('submit', event => {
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
  progressDialog.close();
  saveGoals(goals.map(item => item.id === goal.id ? updated : item), 'Progresso registrado.');
  renderGoals();
  focusGoal(goal.id);
});

window.addEventListener('storage', event => {
  if (event.key !== goalsKey) return;
  goals = readGoals();
  renderGoals();
});
renderGoals();

for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => get(button.dataset.close).close());
}

function readDemo(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

const dateKey = 'stellardo.demonstracao.datas.v1';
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
const sampleStart = today();
const sampleDates = [
  { id: 'date1', name: 'Aniversário de namoro (exemplo)', date: isoDate(sampleStart + 3 * dayMs), yearly: true, lead: 7 },
  { id: 'date2', name: 'Dia da mudança (exemplo)', date: isoDate(sampleStart + 19 * dayMs), yearly: false, lead: 3 }
];
let specialDates = readDemo(dateKey, sampleDates);
let editingDateId = null;
let lastDateRender = sampleStart;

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
dateForm.addEventListener('submit', event => {
  event.preventDefault();
  const name = dateFields.name.value.trim();
  if (!name) {
    get('date-feedback').textContent = 'Dê um nome à data especial.';
    dateFields.name.focus();
    return;
  }
  const item = { id: editingDateId ?? newId(), name, date: dateFields.date.value, yearly: dateFields.yearly.checked, lead: Number(dateFields.lead.value) };
  specialDates = editingDateId ? specialDates.map(old => old.id === item.id ? item : old) : [...specialDates, item];
  const saved = storeDemo(dateKey, specialDates);
  dateDialog.close();
  get('dates-status').textContent = saved ? 'Data salva.' : 'Data disponível até recarregar a página.';
  renderDates();
  get('new-date').focus();
});

window.addEventListener('hashchange', renderDates);
window.addEventListener('storage', event => {
  if (event.key === dateKey) {
    specialDates = readDemo(dateKey, sampleDates);
    renderDates();
  }
});
function refreshCalendar() {
  if (lastDateRender !== today()) renderDates();
}
document.addEventListener('visibilitychange', refreshCalendar);
window.setInterval(refreshCalendar, 60_000);
renderDates();

const careDialog = get('care-dialog');
const careForm = get('care-form');
const careFields = ['blood', 'allergies', 'medication', 'contact'];
get('edit-care').addEventListener('click', () => careDialog.showModal());
careForm.addEventListener('submit', event => {
  event.preventDefault();
  for (const field of careFields) get('care-' + field).textContent = careForm.elements[field].value.trim() || 'A preencher';
  careDialog.close();
});
get('care-share').addEventListener('change', event => {
  get('care-state').textContent = event.target.checked
    ? 'Autorização simulada para Stella. Você pode desmarcar a qualquer momento.'
    : 'Sua ficha está privada na prévia.';
});

const marketKey = 'stellardo.demonstracao.mercado.v1';
const sampleMarket = {
  selected: 'week',
  lists: [
    { id: 'week', name: 'Compra da semana', items: [
      { id: 'rice', name: 'Arroz', quantity: '1 pacote', done: false },
      { id: 'tomato', name: 'Tomate', quantity: '6 unidades', done: false },
      { id: 'milk', name: 'Leite', quantity: '2 litros', done: false },
      { id: 'coffee', name: 'Café', quantity: '1 pacote', done: true }
    ] },
    { id: 'pantry', name: 'Reposição da despensa', items: [
      { id: 'pasta', name: 'Macarrão', quantity: '2 pacotes', done: false }
    ] }
  ]
};
const marketPicker = get('market-list-picker');
const marketAdd = get('market-item-form');
const marketListDialog = get('market-list-dialog');
const marketListForm = get('market-list-form');
const marketEditDialog = get('market-edit-dialog');
const marketEditForm = get('market-edit-form');
const marketFilters = [...document.querySelectorAll('[data-market-filter]')];
let market = readDemo(marketKey, sampleMarket);
let marketFilter = 'all';
let editingMarketListId;
let marketEdit;
let marketRemoval;

function marketList() {
  return market.lists.find(list => list.id === market.selected) ?? market.lists[0];
}

function saveMarket(next, message = '') {
  market = next;
  const saved = storeDemo(marketKey, market);
  get('market-status').textContent = saved ? message : 'Alterações disponíveis até recarregar a página.';
  renderMarket();
}

function replaceMarketItems(id, items, message) {
  const lists = market.lists.map(list => list.id === id ? { ...list, items } : list);
  saveMarket({ ...market, lists }, message);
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
  check.addEventListener('change', () => {
    const items = list.items.map(other => other.id === item.id ? { ...other, done: check.checked } : other);
    replaceMarketItems(list.id, items, item.name + (check.checked ? ' marcado como comprado.' : ' voltou aos pendentes.'));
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
  saveMarket({ ...market, selected: marketPicker.value });
});
for (const button of marketFilters) {
  button.addEventListener('click', () => {
    marketFilter = button.dataset.marketFilter;
    renderMarket();
  });
}

marketAdd.addEventListener('submit', event => {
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
  replaceMarketItems(list.id, [item, ...list.items], 'Item adicionado.');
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
marketListForm.addEventListener('submit', event => {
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
  marketListDialog.close();
  saveMarket({ selected: list.id, lists }, existing ? 'Lista renomeada.' : 'Lista criada.');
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

marketEditForm.addEventListener('submit', event => {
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
  marketEditDialog.close();
  replaceMarketItems(list.id, items, 'Item atualizado.');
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

window.addEventListener('storage', event => {
  if (event.key !== marketKey) return;
  market = readDemo(marketKey, sampleMarket);
  renderMarket();
});
renderMarket();
