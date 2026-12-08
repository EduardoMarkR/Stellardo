import { taskCategories, updateTasks } from './household-tasks.mjs';

const formatDeadline = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const localDate = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-');

function demonstration() {
  const viewer = 'demo-eduardo';
  const other = 'demo-stella';
  const dayFromToday = offset => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return localDate(date);
  };
  const tasks = [
    ['Limpar o banheiro', 'Limpeza', viewer, dayFromToday(1), 'Repor o sabonete e trocar a toalha.', null],
    ['Consertar a torneira da cozinha', 'Conserto', other, dayFromToday(3), 'Ver se o vazamento vem da vedação.', null],
    ['Organizar o armário da lavanderia', 'Rotina', 'both', dayFromToday(6), '', null],
    ['Limpar as janelas da sala', 'Limpeza', '', '', '', null],
    ['Separar o lixo reciclável', 'Rotina', viewer, '', '', other]
  ].map(([title, category, assignee, due, note, completedBy]) => ({
    id: crypto.randomUUID(), title, category, assignee, due, note, completedBy, version: 1
  }));
  return { linked: true, viewer, members: [{ id: viewer, name: 'Eduardo' }, { id: other, name: 'Stella' }], tasks };
}

function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
}

export function householdChores({ get, request, user, resession }) {
  const board = get('chores-board');
  const gate = get('chores-gate');
  const status = get('chores-status');
  const add = get('chores-add');
  const next = get('chores-next');
  const feedback = get('chores-feedback');
  const pendingList = get('chores-pending');
  const completedList = get('chores-completed');
  const counts = get('chores-workload');
  const filters = [...document.querySelectorAll('[data-chores-filter]')];
  const dialog = get('chores-dialog');
  const form = get('chores-form');
  const fields = form.elements;
  const formFeedback = get('chores-form-feedback');
  const remove = get('chores-remove');
  const save = form.querySelector('[type=submit]');
  fields.category.replaceChildren(...taskCategories.map(category => new Option(category, category)));

  let current;
  let filter = 'all';
  let demo = false;
  let active = false;
  let loading = false;
  let busy = false;
  let revision = 0;
  let draft;
  let rendered = '';

  function assigneeName(id) {
    if (id === 'both') return 'Em conjunto';
    return current.members.find(member => member.id === id)?.name || 'Sem responsável';
  }

  function taskRow(task, today) {
    const item = node('li');
    const check = node('input', null, 'chores-check');
    check.type = 'checkbox';
    check.checked = Boolean(task.completedBy);
    check.id = 'chores-check-' + task.id;
    check.disabled = busy;
    check.setAttribute('aria-label', (check.checked ? 'Reabrir ' : 'Concluir ') + task.title);
    check.addEventListener('change', async () => {
      await act({ type: 'check', id: task.id, version: task.version, done: check.checked });
      const updated = get(check.id);
      (updated ?? add).focus();
    });
    const content = node('div', null, 'chores-item-content');
    content.append(node('strong', task.title));
    if (task.note) content.append(node('p', task.note, 'muted chores-note'));
    const details = node('div', null, 'chores-item-meta');
    details.append(node('span', task.category, 'chores-category'), node('span', assigneeName(task.assignee)));
    if (task.completedBy) details.append(node('span', 'Concluída por ' + assigneeName(task.completedBy)));
    else if (task.due) {
      const late = task.due < today;
      const date = node('time', (late ? 'Atrasada · ' : task.due === today ? 'Hoje · ' : 'Até ') + formatDeadline.format(new Date(task.due + 'T00:00:00Z')), late ? 'chores-overdue' : '');
      date.dateTime = task.due;
      details.append(date);
    }
    content.append(details);
    const edit = node('button', 'Editar', 'text-button');
    edit.type = 'button';
    edit.disabled = busy;
    edit.setAttribute('aria-label', 'Editar ' + task.title);
    edit.addEventListener('click', () => openEditor(task));
    item.append(check, content, edit);
    return item;
  }

  function render() {
    const linked = Boolean(current?.linked);
    const account = user();
    board.hidden = add.hidden = !linked;
    gate.hidden = linked || Boolean(account && !current);
    add.disabled = busy;
    next.href = account ? '#compartilhados' : '#login';
    next.textContent = account ? 'Vincular contas' : 'Entrar no Stellardo';
    const message = demo ? 'Demonstração com dados fictícios. Alterações duram só nesta visita.' : linked ? ''
      : !account ? 'Entrem nas suas contas para dividir os afazeres em dois celulares.'
        : current ? 'Vinculem as contas em Compartilhados para abrir a lista.' : 'Carregando a lista…';
    if (status.textContent !== message) status.textContent = message;

    const today = localDate(new Date());
    const key = JSON.stringify([current, filter, busy, today]);
    if (key === rendered) return;
    rendered = key;
    for (const control of filters) control.setAttribute('aria-pressed', String(control.dataset.choresFilter === filter));
    const tasks = current?.tasks ?? [];
    const matches = task => filter === 'all' || (filter === 'mine' ? [current.viewer, 'both'].includes(task.assignee) : !task.assignee);
    const pending = tasks.filter(task => !task.completedBy);
    const visible = pending.filter(matches).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
    const completed = tasks.filter(task => task.completedBy && matches(task));
    pendingList.replaceChildren(...visible.map(task => taskRow(task, today)));
    completedList.replaceChildren(...completed.map(task => taskRow(task, today)));
    get('chores-empty').hidden = Boolean(visible.length);
    get('chores-completed-section').hidden = !completed.length;
    get('chores-workload-empty').hidden = linked;
    const assignees = linked ? [...current.members.map(member => member.id), 'both', ''] : [];
    counts.replaceChildren(...assignees.flatMap(id => [node('dt', assigneeName(id)), node('dd', String(pending.filter(task => task.assignee === id).length))]));
  }

  async function sync() {
    if (!active || demo || !user() || loading || busy || document.hidden) return;
    const version = revision;
    loading = true;
    try {
      const result = await request('chores');
      if (version !== revision) return;
      if (dialog.open && result.pairId !== current?.pairId) dialog.close();
      current = result;
      render();
    } catch (error) {
      if (version !== revision) return;
      if (error.status === 401 || error.status === 409) {
        current = undefined;
        if (dialog.open) dialog.close();
        render();
        void resession();
      }
      if (!current) {
        const message = error.status === 404 ? 'A lista compartilhada está disponível na prévia atualizada do Stellardo.'
          : error.status ? error.message : 'Conexão indisponível. Tentando novamente…';
        if (status.textContent !== message) status.textContent = message;
      }
    } finally {
      if (version === revision) loading = false;
    }
  }

  async function act(action) {
    if (!active || !current?.linked || busy) return;
    const version = ++revision;
    const errorTarget = dialog.open ? formFeedback : feedback;
    errorTarget.textContent = '';
    loading = false;
    busy = true;
    save.disabled = remove.disabled = true;
    render();
    try {
      const result = demo ? { ...current, tasks: updateTasks(current.tasks, current.members.map(member => member.id), current.viewer, action) }
        : await request('chores', { ...action, pairId: current.pairId });
      if (version !== revision) return;
      current = result;
      if (dialog.open) dialog.close();
      feedback.textContent = action.type === 'save' ? 'Tarefa salva.' : action.type === 'remove' ? 'Tarefa excluída.'
        : action.done ? 'Tarefa concluída.' : 'Tarefa reaberta.';
    } catch (error) {
      if (version === revision) errorTarget.textContent = error.status ? error.message : 'Conexão indisponível. Tente novamente.';
    } finally {
      if (version === revision) {
        busy = false;
        save.disabled = remove.disabled = false;
        render();
        void sync();
      }
    }
  }

  function openEditor(task) {
    if (!current?.linked || busy) return;
    draft = task ?? { id: crypto.randomUUID(), version: 0, title: '', category: taskCategories[0], assignee: '', due: '', note: '' };
    get('chores-form-title').textContent = task ? 'Editar tarefa' : 'Nova tarefa';
    fields.assignee.replaceChildren(...['', ...current.members.map(member => member.id), 'both'].map(id => new Option(assigneeName(id), id)));
    for (const field of ['title', 'category', 'assignee', 'due', 'note']) fields[field].value = draft[field];
    remove.hidden = !task;
    formFeedback.textContent = '';
    dialog.showModal();
    fields.title.focus();
  }

  function showDemo() {
    revision++;
    loading = busy = false;
    current = demonstration();
    demo = true;
    render();
  }

  function reset() {
    revision++;
    active = location.hash === '#afazeres';
    loading = busy = demo = false;
    save.disabled = remove.disabled = false;
    current = undefined;
    filter = 'all';
    feedback.textContent = '';
    if (dialog.open) dialog.close();
    if (active && new URLSearchParams(location.search).get('demo') === 'afazeres') showDemo();
    else { render(); void sync(); }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    void act({ type: 'save', ...Object.fromEntries(new FormData(form)), id: draft.id, version: draft.version });
  });
  remove.addEventListener('click', () => {
    if (confirm('Excluir esta tarefa da lista compartilhada?')) void act({ type: 'remove', id: draft.id, version: draft.version });
  });
  add.addEventListener('click', () => openEditor());
  get('chores-demo').addEventListener('click', showDemo);
  for (const control of filters) control.addEventListener('click', () => {
    filter = control.dataset.choresFilter;
    render();
  });
  window.addEventListener('hashchange', () => {
    if (active || location.hash === '#afazeres') reset();
  });
  document.addEventListener('visibilitychange', () => void sync());
  window.setInterval(sync, 3000);
  reset();
  return { reset };
}
