import { accountKinds, applyWalletAction, categories, suggestedCategory, walletBalances, walletInvoices } from './wallet-data.mjs';
import { walletTools } from './wallet-tools.mjs';

const get = id => document.getElementById(id);
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dateFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const brl = cents => currency.format(cents / 100);
const dayLabel = value => dateFormat.format(new Date(value + 'T00:00:00Z'));
const monthLabel = value => monthFormat.format(new Date(value + '-01T00:00:00Z'));
const localDate = new Date();
const pad = number => String(number).padStart(2, '0');
const today = localDate.getFullYear() + '-' + pad(localDate.getMonth() + 1) + '-' + pad(localDate.getDate());
const currentMonth = today.slice(0, 7);
const demoDate = day => currentMonth + '-' + pad(day);
const authForm = get('login-form');
const authFields = authForm.elements;
const authFeedback = get('login-feedback');
const walletDialog = get('wallet-dialog');
const walletForm = get('wallet-form');
const walletFields = get('wallet-fields');
const monthInput = get('wallet-month');
const tabButtons = [...document.querySelectorAll('[data-wallet-tab]')];
monthInput.value = currentMonth;

const sample = () => ({
  accounts: [
    { id: 'day', name: 'Conta do dia a dia', kind: 'Conta corrente', initial: 62500 },
    { id: 'savings', name: 'Minha reserva', kind: 'Poupança', initial: 119000 }
  ],
  entries: [
    { id: 'sample1', account: 'day', type: 'income', name: 'Receita mensal', date: demoDate(5), amount: 310000, category: 'Renda' },
    { id: 'sample2', account: 'day', type: 'expense', name: 'Supermercado', date: demoDate(6), amount: 24890, category: 'Alimentação' },
    { id: 'sample3', account: 'day', type: 'expense', name: 'Internet', date: demoDate(7), amount: 10990, category: 'Moradia' },
    { id: 'sample4', account: 'day', target: 'savings', type: 'transfer', name: 'Guardar na reserva', date: demoDate(7), amount: 22000 }
  ],
  cards: [{ id: 'credit', name: 'Cartão do dia a dia', limit: 360000, dueDay: 20 }],
  purchases: [
    { id: 'sample5', card: 'credit', name: 'Cadeira de trabalho', amount: 44990, installments: 3, month: currentMonth },
    { id: 'sample6', card: 'credit', name: 'Farmácia', amount: 7290, installments: 1, month: currentMonth }
  ],
  reminders: [{ id: 'sample7', name: 'Conta de energia', amount: 13650, date: demoDate(18), completed: false }],
  budgets: [{ month: currentMonth, category: 'Alimentação', limit: 53000 }, { month: currentMonth, category: 'Moradia', limit: 10500 },
    { month: currentMonth, category: 'Transporte', limit: 25000 }]
});

let demo = new URLSearchParams(location.search).get('demo') === 'carteira';
let user = null;
let wallet = demo ? sample() : null;
let selectedTab = 'entries';
let authMode = 'login';
let loadVersion = 0;
let loggedInRequest = false;
let actionBuilder;

function element(tag, text, css) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (css) node.className = css;
  return node;
}

function button(label, handler, css = 'primary-button') {
  const node = element('button', label, css);
  node.type = 'button';
  node.addEventListener('click', handler);
  return node;
}

async function request(url, body) {
  const longerRequest = url.startsWith('finance/') || (url === 'relationship' && body?.type === 'ask');
  const options = { signal: AbortSignal.timeout(longerRequest ? 45_000 : 8000), headers: {} };
  if (user && url !== 'signup' && url !== 'login' && url !== 'session') options.headers['X-Stellardo-Account'] = user.id;
  if (body !== undefined) {
    options.method = 'POST';
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  const response = await fetch('/api/' + url, options);
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || 'Não foi possível concluir a operação.'), { status: response.status });
  return result;
}

function errorText(error) {
  return error.status || error.message === 'Confira o valor informado.' ? error.message : 'Conexão indisponível. Tente novamente.';
}

function busy(form, value) {
  form.querySelector('button[type=submit]').disabled = value;
  form.setAttribute('aria-busy', String(value));
}

function showAuth() {
  get('account-link').textContent = user ? 'Minha conta' : 'Entrar';
  get('rail-profile-name').textContent = user?.name ?? 'Eduardo';
  get('rail-profile-avatar').textContent = user ? [...user.name][0] : 'E';
  get('rail-profile-caption').textContent = user ? 'Perfil individual' : 'Perfil de demonstração';
  get('login-switch').hidden = Boolean(user);
  authForm.hidden = Boolean(user);
  get('login-demo').hidden = Boolean(user);
  get('account-session').hidden = !user;
  get('account-email').textContent = user?.email ?? '';
  get('login-title').textContent = user ? 'Olá, ' + user.name + '.' : 'Sua vida financeira começa aqui.';
  get('login-caption').textContent = user ? 'Sua sessão está ativa neste navegador.' : 'Acesse sua conta individual do Stellardo.';
}

function setUser(next) {
  loadVersion++;
  user = next;
  demo = false;
  wallet = null;
  if (walletDialog.open) walletDialog.close();
  showAuth();
  tools.reset();
  chat?.reset();
  coach?.reset();
  chores?.reset();
  render();
}

function selectAuth(mode) {
  authMode = mode;
  const signup = mode === 'signup';
  get('login-name-label').hidden = !signup;
  authFields.name.disabled = !signup;
  authFields.name.required = signup;
  authFields.password.autocomplete = signup ? 'new-password' : 'current-password';
  get('login-submit').textContent = signup ? 'Criar minha conta' : 'Entrar';
  for (const control of document.querySelectorAll('[data-auth-mode]')) {
    control.setAttribute('aria-pressed', String(control.dataset.authMode === mode));
  }
  authFeedback.textContent = '';
}

for (const control of document.querySelectorAll('[data-auth-mode]')) {
  control.addEventListener('click', () => selectAuth(control.dataset.authMode));
}
authForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (loggedInRequest) return;
  loggedInRequest = true;
  busy(authForm, true);
  authFeedback.textContent = '';
  try {
    const result = await request(authMode, Object.fromEntries(new FormData(authForm)));
    authForm.reset();
    setUser(result.user);
    location.hash = '#carteira';
  } catch (error) {
    authFeedback.textContent = errorText(error);
  } finally {
    loggedInRequest = false;
    busy(authForm, false);
  }
});
get('logout-button').addEventListener('click', async event => {
  const control = event.currentTarget;
  control.disabled = true;
  authFeedback.textContent = '';
  try {
    await request('logout', {});
    setUser(null);
    selectAuth('login');
    authFeedback.textContent = 'Sessão encerrada.';
    authFields.email.focus();
  } catch (error) {
    authFeedback.textContent = errorText(error);
  } finally {
    control.disabled = false;
  }
});

async function loadWallet() {
  if (!user || location.hash !== '#carteira') return;
  const version = ++loadVersion;
  try {
    const result = await request('wallet');
    if (version !== loadVersion) return;
    wallet = result;
    render();
  } catch (error) {
    if (version !== loadVersion) return;
    if (error.status === 401 || error.status === 409) {
      setUser(null);
      await syncSession();
      return;
    }
    get('wallet-gate-caption').textContent = errorText(error);
  }
}

function openDemo() {
  if (!user) {
    demo = true;
    wallet = sample();
    selectedTab = 'entries';
    render();
  }
  location.hash = '#carteira';
}

get('wallet-demo').addEventListener('click', openDemo);
get('login-demo').addEventListener('click', openDemo);
get('wallet-stop-demo').addEventListener('click', () => {
  setUser(null);
  const url = new URL(location.href);
  url.searchParams.delete('demo');
  history.replaceState(null, '', url);
});

const headings = {
  entries: ['Extrato do mês', 'Receitas, despesas e transferências registradas no período.'],
  accounts: ['Minhas contas', 'Saldos calculados com base nos lançamentos e transferências.'],
  cards: ['Cartões e faturas', 'Compras parceladas, limite e faturas por mês.'],
  due: ['Vencimentos do mês', 'Contas a lembrar e faturas com data de vencimento.'],
  budget: ['Orçamento por categoria', 'Acompanhe quanto gastou em relação aos limites deste mês.'],
  bank: ['Open Finance', 'Autorize conexões e busque lançamentos para revisão.']
};
const typeLabel = { income: 'Receita', expense: 'Despesa', transfer: 'Transferência', bill: 'Pagamento de fatura' };
const currentEntries = () => wallet.entries.filter(item => item.date.startsWith(monthInput.value)).sort((a, b) => b.date.localeCompare(a.date));
const accountName = id => wallet.accounts.find(account => account.id === id)?.name ?? '';
const cardName = id => wallet.cards.find(card => card.id === id)?.name ?? '';

function row(marker, tone, name, detail, amount, action) {
  const item = element('article', undefined, 'wallet-row');
  const icon = element('span', marker, 'wallet-row-icon ' + tone);
  icon.setAttribute('aria-hidden', 'true');
  const main = element('div', undefined, 'wallet-row-main');
  main.append(element('strong', name), element('small', detail));
  item.append(icon, main, element('strong', amount, 'wallet-row-amount ' + tone));
  if (action) item.append(action);
  return item;
}

function empty(text) {
  return element('p', text, 'wallet-empty muted');
}

function renderEntries(entries) {
  if (!entries.length) return [empty('Nenhum lançamento neste mês.')];
  return entries.map(item => {
    const transfer = item.type === 'transfer';
    const tone = item.type === 'income' ? 'positive' : transfer ? 'neutral' : 'negative';
    const sign = item.type === 'income' ? '+' : transfer ? '' : '−';
    const account = transfer ? accountName(item.account) + ' → ' + accountName(item.target) : accountName(item.account);
    const action = ['income', 'expense'].includes(item.type) ? button('Opções', () => openEntrySettings(item), 'text-button') : null;
    if (action) action.setAttribute('aria-label', 'Opções · ' + item.name);
    return row(transfer ? '↔' : item.type === 'income' ? '↑' : '↓', tone, item.name,
      [dayLabel(item.date), item.category ?? typeLabel[item.type], account].join(' · '), sign + brl(item.amount), action);
  });
}

function renderAccounts(balances) {
  if (!wallet.accounts.length) return [empty('Cadastre sua primeira conta para lançar receitas e despesas.')];
  return wallet.accounts.map(account => row('◈', 'neutral', account.name, account.kind, brl(balances.get(account.id))));
}

function renderCards(invoices) {
  if (!wallet.cards.length) return [empty('Cadastre um cartão para acompanhar as faturas.')];
  return wallet.cards.map(card => {
    const box = element('article', undefined, 'wallet-credit-card');
    const outstanding = invoices.filter(invoice => invoice.card === card.id).reduce((total, invoice) => total + invoice.remaining, 0);
    const current = invoices.find(invoice => invoice.card === card.id && invoice.month === monthInput.value);
    box.append(element('h3', card.name), element('p', 'Limite disponível estimado', 'muted'),
      element('strong', brl(card.limit - outstanding), 'card-available'),
      element('p', 'Limite total ' + brl(card.limit) + ' · vencimento dia ' + card.dueDay, 'muted'));
    const invoice = element('div', undefined, 'credit-invoice');
    invoice.append(element('span', current ? (current.remaining ? 'Fatura em aberto' : 'Fatura quitada') + ' · ' + brl(current.remaining) : 'Sem fatura no mês', 'muted'));
    if (current) invoice.append(button('Ver fatura', () => openInvoice(current), 'text-button'));
    box.append(invoice);
    return box;
  });
}

function renderDue(invoices) {
  const reminders = wallet.reminders.filter(item => item.date.startsWith(monthInput.value))
    .map(item => ({ ...item, invoice: false }));
  const current = invoices.filter(item => item.month === monthInput.value).map(item => ({
    ...item, invoice: true, name: 'Fatura · ' + cardName(item.card), completed: item.remaining === 0
  }));
  const all = [...reminders, ...current].sort((a, b) => a.date.localeCompare(b.date));
  if (!all.length) return [empty('Nenhum vencimento neste mês.')];
  return all.map(item => {
    const detail = dayLabel(item.date) + ' · ' + (item.completed ? 'Concluído' : item.date < today ? 'Em atraso' : 'Pendente');
    const action = item.invoice ? button('Ver fatura', () => openInvoice(item), 'text-button') :
      button(item.completed ? 'Reabrir' : 'Concluir', () => toggleReminder(item), 'text-button');
    action.setAttribute('aria-label', action.textContent + ' · ' + item.name);
    return row('◷', item.completed ? 'positive' : 'neutral', item.name, detail, brl(item.invoice && !item.completed ? item.remaining : item.amount), action);
  });
}

function panelActions() {
  if (selectedTab === 'entries') {
    const first = wallet.accounts.length ? button('Novo lançamento', () => openEntry()) : button('Nova conta', openAccount);
    const actions = [first];
    if (wallet.accounts.length) actions.unshift(button('Importar extrato', () => tools.openImport(), 'text-button'));
    if (currentEntries().length) actions.unshift(button('Exportar CSV', exportEntries, 'text-button'));
    return actions;
  }
  if (selectedTab === 'accounts') return [button('Nova conta', openAccount)];
  if (selectedTab === 'cards') return wallet.cards.length
    ? [button('Novo cartão', openCard, 'text-button'), button('Registrar compra', openPurchase)]
    : [button('Novo cartão', openCard)];
  if (selectedTab === 'budget') return [button('Análise por IA', tools.openInsights)];
  if (selectedTab === 'due') return [button('Novo vencimento', openReminder)];
  return [];
}

function render() {
  get('wallet-gate').hidden = Boolean(wallet);
  get('wallet-content').hidden = !wallet;
  get('wallet-stop-demo').hidden = !demo;
  get('wallet-gate-caption').textContent = user ? 'Carregando sua carteira…' : 'Entre com sua conta para ver seus registros.';
  get('wallet-demo').hidden = Boolean(user);
  if (!wallet) {
    get('wallet-results').replaceChildren();
    get('wallet-status').textContent = '';
    return;
  }
  get('wallet-profile').textContent = demo ? 'Demonstração · registros fictícios desta sessão' : 'Carteira individual · ' + user.name;
  const balances = walletBalances(wallet);
  const entries = currentEntries();
  const sum = predicate => entries.filter(predicate).reduce((total, item) => total + item.amount, 0);
  get('wallet-balance').textContent = brl([...balances.values()].reduce((total, amount) => total + amount, 0));
  get('wallet-income').textContent = brl(sum(item => item.type === 'income'));
  get('wallet-expenses').textContent = brl(sum(item => item.type === 'expense' || item.type === 'bill'));
  const [title, caption] = headings[selectedTab];
  get('wallet-panel-title').textContent = title;
  get('wallet-panel-caption').textContent = caption;
  for (const control of tabButtons) control.setAttribute('aria-pressed', String(control.dataset.walletTab === selectedTab));
  get('wallet-actions').replaceChildren(...panelActions());
  const invoices = selectedTab === 'cards' || selectedTab === 'due' ? walletInvoices(wallet) : [];
  const rows = { entries: () => renderEntries(entries), accounts: () => renderAccounts(balances),
    cards: () => renderCards(invoices), due: () => renderDue(invoices), budget: tools.renderBudget, bank: tools.renderBank };
  const results = get('wallet-results');
  results.classList.toggle('wallet-credit-grid', selectedTab === 'cards');
  results.replaceChildren(...rows[selectedTab]());
}

for (const control of tabButtons) {
  control.addEventListener('click', () => {
    selectedTab = control.dataset.walletTab;
    get('wallet-status').textContent = '';
    render();
    if (selectedTab === 'bank') tools.refreshSettings(true);
  });
}
monthInput.addEventListener('change', () => {
  if (!monthInput.validity.valid) monthInput.value = currentMonth;
  render();
});

function field(name, label, config = {}) {
  const wrapper = element('label', label);
  const input = document.createElement(config.options ? 'select' : 'input');
  input.name = name;
  if (config.options) {
    for (const option of config.options) {
      const [value, title] = Array.isArray(option) ? option : [option, option];
      input.add(new Option(title, value));
    }
  }
  for (const [key, value] of Object.entries(config)) if (key !== 'options') input[key] = value;
  input.required = true;
  wrapper.append(input);
  return wrapper;
}

const moneyField = (name = 'amount', label = 'Valor (R$)', value = '') =>
  field(name, label, { inputMode: 'decimal', maxLength: 15, placeholder: '0,00', value });
const nameField = (label = 'Descrição') => field('name', label, { maxLength: 65 });
const dateField = (name, label) => field(name, label, { type: 'date', min: '2000-01-01', max: '2099-12-31', value: today });
const walletOptions = items => items.map(item => [item.id, item.name]);
const chooseAccount = (name = 'account', label = 'Conta') => field(name, label, { options: walletOptions(wallet.accounts) });

function cents(value) {
  const text = value.trim();
  if (!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(text)) return NaN;
  const [whole, part = ''] = text.replace(/[-.]/g, '').split(',');
  return (Number(whole) * 100 + Number(part.padEnd(2, '0'))) * (text.startsWith('-') ? -1 : 1);
}

function form(title, caption, fields, action, submit = 'Salvar') {
  get('wallet-dialog-title').textContent = title;
  get('wallet-dialog-caption').textContent = caption;
  get('wallet-feedback').textContent = '';
  get('wallet-save').textContent = submit;
  get('wallet-save').hidden = !action;
  walletFields.replaceChildren(...fields);
  actionBuilder = action;
  if (!walletDialog.open) walletDialog.showModal();
  walletFields.querySelector('input,select')?.focus();
}

function openAccount() {
  form('Nova conta', 'Use o saldo inicial que você quer registrar no Stellardo.', [
    nameField('Nome da conta'), field('kind', 'Tipo de conta', { options: accountKinds }), moneyField('initial', 'Saldo inicial (R$)', '0,00')
  ], fields => ({ type: 'account', name: fields.name, kind: fields.kind, initial: cents(fields.initial) }));
}

function openEntry() {
  const types = [['expense', 'Despesa'], ['income', 'Receita']];
  if (wallet.accounts.length > 1) types.push(['transfer', 'Transferência entre minhas contas']);
  const type = field('entryType', 'Tipo de lançamento', { options: types });
  const category = field('category', 'Categoria', { options: categories });
  const name = nameField();
  let customized = false;
  category.lastChild.addEventListener('change', () => { customized = true; });
  const suggest = () => {
    if (!customized) category.lastChild.value = suggestedCategory(name.lastChild.value, type.lastChild.value);
  };
  name.lastChild.addEventListener('input', suggest);
  const target = chooseAccount('target', 'Conta de destino');
  const update = () => {
    const isTransfer = type.lastChild.value === 'transfer';
    category.hidden = category.lastChild.disabled = isTransfer;
    target.hidden = target.lastChild.disabled = !isTransfer;
    suggest();
  };
  type.lastChild.addEventListener('change', update);
  update();
  form('Novo lançamento', 'O saldo das contas é atualizado ao salvar.', [
    type, name, moneyField(), dateField('date', 'Data'), chooseAccount(), category, target
  ], fields => ({ type: 'entry', ...fields, amount: cents(fields.amount) }));
}

function openCard() {
  form('Novo cartão', 'Cadastre um nome, o limite e o dia em que a fatura vence.', [
    nameField('Nome do cartão'), moneyField('limit', 'Limite total (R$)'),
    field('dueDay', 'Dia de vencimento', { type: 'number', min: 1, max: 31, value: 20 })
  ], fields => ({ type: 'card', name: fields.name, limit: cents(fields.limit), dueDay: Number(fields.dueDay) }));
}

function openPurchase() {
  form('Registrar compra no cartão', 'As parcelas aparecem nas faturas a partir do mês selecionado.', [
    nameField(), field('card', 'Cartão', { options: walletOptions(wallet.cards) }), moneyField(),
    field('installments', 'Número de parcelas', { type: 'number', min: 1, max: 60, value: 1 }),
    field('month', 'Mês da primeira fatura', { type: 'month', min: '2000-01', max: '2099-12', value: monthInput.value })
  ], fields => ({ type: 'purchase', ...fields, amount: cents(fields.amount), installments: Number(fields.installments) }));
}

function openInvoice(invoice) {
  const list = element('ul', undefined, 'invoice-details');
  for (const purchase of invoice.details) {
    const item = element('li');
    item.append(element('span', purchase.name + (purchase.count > 1 ? ' · ' + purchase.part + '/' + purchase.count : '')),
      element('strong', brl(purchase.amount)));
    list.append(item);
  }
  const canPay = invoice.remaining > 0 && wallet.accounts.length > 0;
  const caption = monthLabel(invoice.month) + ' · vence em ' + dayLabel(invoice.date) + ' · em aberto ' + brl(invoice.remaining);
  const payment = canPay ? [chooseAccount('account', 'Conta usada no pagamento'), dateField('date', 'Data do pagamento')] : [];
  const action = canPay ? fields => ({ type: 'pay', invoice: invoice.key, ...fields }) : null;
  if (invoice.remaining > 0 && !canPay) payment.push(button('Cadastrar conta para registrar pagamento', openAccount));
  form('Fatura · ' + cardName(invoice.card), caption, [list, ...payment], action, 'Registrar pagamento da fatura');
}

function openReminder() {
  form('Novo vencimento', 'O lembrete acompanha o vencimento sem alterar o saldo registrado.', [
    nameField('Nome do compromisso'), moneyField(), dateField('date', 'Vencimento')
  ], fields => ({ type: 'reminder', ...fields, amount: cents(fields.amount) }));
}

function openBudget(item) {
  const month = monthInput.value;
  const value = (item.limit / 100).toFixed(2).replace('.', ',');
  form('Limite · ' + item.category, 'Informe o limite deste mês. Use R$ 0,00 para retirar o limite.', [
    moneyField('limit', 'Limite mensal (R$)', value)
  ], fields => ({ type: 'budget', month, category: item.category, limit: cents(fields.limit) }));
}

function openEntrySettings(entry) {
  const sharing = tools.shareControl(entry);
  const category = field('category', 'Categoria', { options: categories, value: entry.category ?? 'Outros' });
  form(entry.name, 'Confira a categoria e, com as contas vinculadas, controle o acesso ao lançamento.', [
    category, ...(sharing ? [sharing] : [])
  ], fields => ({ type: 'category', id: entry.id, category: fields.category }), 'Salvar categoria');
}

async function saveAction(action) {
  if (demo) {
    wallet = applyWalletAction(wallet, action, Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => pad(byte)).join('-'));
  } else {
    const version = ++loadVersion;
    const result = await request('wallet', action);
    if (version !== loadVersion) return;
    wallet = result;
  }
  render();
  get('wallet-status').textContent = 'Registro salvo.';
}

async function toggleReminder(reminder) {
  try {
    await saveAction({ type: 'reminder-status', id: reminder.id, completed: !reminder.completed });
  } catch (error) {
    if (error.status === 401 || error.status === 409) {
      setUser(null);
      await syncSession();
    }
    get('wallet-status').textContent = errorText(error);
  }
}

walletForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!actionBuilder || walletForm.getAttribute('aria-busy') === 'true') return;
  busy(walletForm, true);
  get('wallet-feedback').textContent = '';
  try {
    await saveAction(actionBuilder(Object.fromEntries(new FormData(walletForm))));
    walletDialog.close();
  } catch (error) {
    if (error.status === 401 || error.status === 409) {
      walletDialog.close();
      setUser(null);
      await syncSession();
    } else get('wallet-feedback').textContent = errorText(error);
  } finally {
    busy(walletForm, false);
  }
});

function exportEntries() {
  const cell = value => {
    const text = String(value);
    const safe = /^[\s\uFEFF]*[=+@-]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const headings = ['Data', 'Tipo', 'Descrição', 'Conta', 'Categoria', 'Valor (R$)'];
  const records = currentEntries().map(item => [item.date, typeLabel[item.type], item.name,
    item.type === 'transfer' ? accountName(item.account) + ' → ' + accountName(item.target) : accountName(item.account),
    item.category ?? '', (item.amount / 100).toFixed(2).replace('.', ',')]);
  const contents = [headings, ...records].map(record => record.map(cell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', contents], { type: 'text/csv;charset=utf-8' }));
  const anchor = element('a');
  anchor.href = url;
  anchor.download = 'stellardo-extrato-' + monthInput.value + '.csv';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function syncSession() {
  const version = loadVersion;
  try {
    const session = await request('session');
    if (version !== loadVersion) return;
    if (session.user?.id !== user?.id) setUser(session.user);
    if (user) await loadWallet();
  } catch (error) {
    if (error.status === 403) {
      authFeedback.textContent = error.message;
      authForm.querySelector('button[type=submit]').disabled = true;
    }
  }
}

window.addEventListener('hashchange', loadWallet);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && ['#carteira', '#educador'].includes(location.hash)) syncSession();
});
const tools = walletTools({
  get, element, button, request, brl, dayLabel, row, openBudget, openAccount,
  user: () => user, wallet: () => wallet, month: () => monthInput.value, tab: () => selectedTab, redraw: render, save: saveAction, resession: syncSession
});
let chat;
let coach;
let chores;
void import('./chores.js').then(({ householdChores }) => {
  chores = householdChores({ get, request, user: () => user, resession: syncSession });
}).catch(() => {
  get('chores-status').textContent = 'A lista compartilhada está disponível na prévia atualizada do Stellardo.';
});
void import('./finance-coach.js').then(({ financeCoach }) => {
  coach = financeCoach({ get, request, user: () => user, walletMonth: () => monthInput.value, brl, monthLabel, resession: syncSession });
}).catch(() => {
  get('coach-status').textContent = 'O chat está disponível na prévia atualizada do Stellardo.';
});
void import('./relationship.js').then(({ relationshipChat }) => {
  chat = relationshipChat({ get, request, user: () => user, resession: syncSession });
}).catch(() => {
  get('relationship-status').textContent = 'A sala está indisponível nesta instalação.';
  for (const topic of document.querySelectorAll('[data-relationship-topic]')) topic.disabled = true;
});
showAuth();
tools.renderCouple();
render();
await syncSession();
