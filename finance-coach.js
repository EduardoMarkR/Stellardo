const exampleAnswers = {
  compare: 'As despesas passaram de R$ 2.100 para R$ 2.250, um aumento de R$ 150 (cerca de 7%). Antes de ajustar o orçamento, verifique se houve uma despesa pontual ou se o aumento tende a se repetir.',
  save: 'Um cenário para poupar R$ 150: reduzir R$ 80 em alimentação e R$ 70 em lazer, se houver margem nessas categorias. São R$ 37,50 por semana em um mês de quatro semanas. Compare o resultado com seu mês real antes de repetir o plano.',
  budget: 'Neste exemplo, moradia ficou em R$ 1.100 e alimentação em R$ 600. Primeiro reserve o que costuma gastar com moradia. Depois escolha um limite de alimentação que caiba nos R$ 2.250 de despesas totais e revise após duas semanas.'
};

export function financeCoach({ get, request, user, walletMonth, brl, monthLabel, resession }) {
  const status = get('coach-status');
  const gate = get('coach-gate');
  const selectors = get('coach-selectors');
  const month = get('coach-month');
  const scope = get('coach-scope');
  const source = get('coach-source');
  const totals = get('coach-totals');
  const log = get('coach-messages');
  const form = get('coach-form');
  const question = get('coach-question');
  const consent = get('coach-consent');
  const feedback = get('coach-feedback');
  const topics = [...document.querySelectorAll('[data-coach-topic]')];
  const submit = form.querySelector('[type=submit]');
  let active = false;
  let example = false;
  let snapshot;
  let messages = [];
  let version = 0;

  function addMessage(role, text) {
    const following = log.scrollHeight - log.scrollTop - log.clientHeight < 42;
    messages.push({ role, text });
    const entry = document.createElement('li');
    entry.className = role === 'user' ? 'relationship-own-message' : 'relationship-ai-message';
    const author = document.createElement('strong');
    author.textContent = role === 'user' ? 'Você' : example ? 'Exemplo de resposta' : 'Educador financeiro';
    const content = document.createElement('p');
    content.textContent = text;
    entry.append(author, content);
    log.append(entry);
    if (following) log.scrollTop = log.scrollHeight;
  }

  function clearConversation() {
    messages = [];
    form.reset();
    submit.disabled = false;
    form.setAttribute('aria-busy', 'false');
    log.replaceChildren();
    feedback.textContent = '';
  }

  function renderSnapshot() {
    totals.hidden = !snapshot;
    totals.replaceChildren();
    if (!snapshot) return;
    const { current, previous } = snapshot;
    const period = monthLabel(current.month);
    const records = current.expenseRecords ? brl(current.expenses) : 'Sem registros';
    const rows = [['Despesas · ' + period, records]];
    if (snapshot.scope === 'personal') rows.push(['Receitas · ' + period, current.incomeRecords ? brl(current.income) : 'Sem receitas registradas']);
    if (previous) rows.push(['Despesas · ' + monthLabel(previous.month), previous.expenseRecords ? brl(previous.expenses) : 'Sem registros']);
    if (current.expenseRecords && previous?.expenseRecords) {
      rows.push(['Variação de despesas', brl(current.expenses - previous.expenses)]);
    }
    for (const [label, value] of rows) {
      const term = document.createElement('dt');
      term.textContent = label;
      const amount = document.createElement('dd');
      amount.textContent = value;
      totals.append(term, amount);
    }
  }

  function render() {
    gate.hidden = example || Boolean(user());
    selectors.hidden = example || !user();
    form.hidden = example || !snapshot?.available || !user();
    for (const topic of topics) topic.disabled = !example && form.hidden;
    if (example) status.textContent = 'Demonstração com valores fictícios. Escolha uma pergunta para ver um exemplo.';
    else if (!user()) status.textContent = 'Entre para conversar usando os registros da sua carteira ou das despesas da casa.';
    else if (snapshot) status.textContent = snapshot.available ? 'Faça uma pergunta sobre o resumo ou sobre organização financeira.' : 'As respostas por IA ainda não estão disponíveis nesta instalação.';
    else status.textContent = 'Carregando o resumo…';
    source.textContent = example ? 'Carteira fictícia para demonstração.' : scope.value === 'house'
      ? 'Despesas registradas na aba Casal. Repasses entre vocês ficam fora do cálculo.'
      : 'Receitas, despesas e limites por categoria da sua carteira. O resumo inclui o mês anterior quando disponível.';
    renderSnapshot();
  }

  async function loadSummary() {
    const revision = ++version;
    snapshot = undefined;
    clearConversation();
    render();
    if (!active || !user() || example) return;
    try {
      const result = await request('finance/coach', { type: 'summary', scope: scope.value, month: month.value });
      if (revision !== version) return;
      snapshot = result;
      scope.options[1].disabled = !result.linked;
      render();
    } catch (error) {
      if (revision !== version) return;
      status.textContent = error.status === 404 ? 'O chat está disponível na prévia atualizada do Stellardo.'
        : error.status ? error.message : 'Resumo indisponível. Tente mudar o mês ou reabrir a tela.';
      if (error.status === 401) void resession();
    }
  }

  function showExample() {
    version++;
    example = true;
    clearConversation();
    snapshot = { scope: 'personal', current: { month: '2026-11', expenses: 225000, income: 310000, expenseRecords: 8, incomeRecords: 1 },
      previous: { month: '2026-10', expenses: 210000, expenseRecords: 7 } };
    render();
    const first = topics[0];
    addMessage('user', first.textContent);
    addMessage('assistant', exampleAnswers[first.dataset.coachTopic]);
  }

  function reset() {
    active = location.hash === '#educador';
    example = false;
    month.value = walletMonth();
    scope.value = 'personal';
    if (active && new URLSearchParams(location.search).get('demo') === 'educador') showExample();
    else void loadSummary();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const text = question.value.trim();
    if (!text || !snapshot?.available || !consent.checked || submit.disabled) return;
    const revision = version;
    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    feedback.textContent = 'Preparando uma resposta…';
    try {
      const { reply, snapshot: updated } = await request('finance/coach', { type: 'ask', month: month.value, scope: scope.value,
        question: text, history: messages.slice(-6), agreed: consent.checked });
      if (revision !== version) return;
      snapshot = updated;
      renderSnapshot();
      addMessage('user', text);
      addMessage('assistant', reply);
      feedback.textContent = '';
      if (question.value.trim() === text) question.value = '';
    } catch (error) {
      if (revision === version) feedback.textContent = error.status ? error.message : 'Conexão indisponível. Tente novamente.';
    } finally {
      if (revision === version) {
        submit.disabled = false;
        form.setAttribute('aria-busy', 'false');
      }
    }
  });

  get('coach-clear').addEventListener('click', () => {
    version++;
    clearConversation();
    question.focus();
  });
  get('coach-demo').addEventListener('click', showExample);
  for (const topic of topics) topic.addEventListener('click', () => {
    if (example) {
      clearConversation();
      addMessage('user', topic.textContent);
      addMessage('assistant', exampleAnswers[topic.dataset.coachTopic]);
    } else {
      if (!question.value.trim()) question.value = topic.textContent;
      question.focus();
    }
  });
  month.addEventListener('change', () => {
    if (!month.validity.valid) month.value = walletMonth();
    void loadSummary();
  });
  scope.addEventListener('change', () => void loadSummary());
  window.addEventListener('hashchange', () => {
    if (active || location.hash === '#educador') reset();
  });
  reset();
  return { reset };
}
