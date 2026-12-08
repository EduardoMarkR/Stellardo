export function relationshipChat({ get, request, user, resession }) {
  const status = get('relationship-status');
  const feedback = get('relationship-feedback');
  const next = get('relationship-next');
  const panel = get('relationship-conversation');
  const empty = get('relationship-empty');
  const log = get('relationship-messages');
  const form = get('relationship-form');
  const text = get('relationship-text');
  const send = form.querySelector('button');
  const aiStatus = get('relationship-ai-status');
  const controls = get('relationship-ai-controls');
  const consent = get('relationship-consent');
  const ask = get('relationship-ask');
  const topics = [...document.querySelectorAll('[data-relationship-topic]')];
  let room;
  let generation = 0;
  let active = false;
  let loading = false;
  let pending = false;
  let messageDraft;
  let renderedIds = '';

  function render() {
    const linked = Boolean(room?.linked);
    status.textContent = linked ? '' : !user() ? 'Entrem em suas contas para continuar.' : room ? 'Vinculem as contas para abrir a sala nos dois celulares.' : 'Carregando a conversa…';
    next.hidden = linked || Boolean(user() && !room);
    next.href = user() ? '#compartilhados' : '#login';
    next.textContent = user() ? 'Ir para Compartilhados' : 'Entrar no Stellardo';
    panel.hidden = !linked;
    controls.hidden = !linked || (!room.available && !room.approved);
    consent.disabled = pending;
    consent.textContent = room?.approved ? 'Retirar minha autorização' : 'Permitir respostas da IA';
    ask.disabled = pending || !linked || !room.available || !room.approved || !room.partnerApproved || !room.messages.length || room.messages.at(-1).ai;
    send.disabled = pending;
    for (const topic of topics) topic.disabled = !linked;
    aiStatus.textContent = !room?.available ? 'Respostas da IA indisponíveis nesta instalação.'
      : room.approved && room.partnerApproved ? 'Os dois autorizaram. Escrevam na sala e chamem a IA quando quiserem.'
        : room.approved ? 'Aguardando autorização da outra pessoa.' : 'Cada pessoa precisa autorizar as respostas da IA.';

    const ids = room?.messages?.map(item => item.id).join(',') ?? '';
    if (ids === renderedIds) return;
    renderedIds = ids;
    const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 48;
    const entries = (room?.messages ?? []).map(item => {
      const entry = document.createElement('li');
      const author = document.createElement('strong');
      const message = document.createElement('p');
      entry.className = item.ai ? 'relationship-ai-message' : item.mine ? 'relationship-own-message' : '';
      author.textContent = item.author;
      message.textContent = item.text;
      entry.append(author, message);
      return entry;
    });
    log.replaceChildren(...entries);
    empty.hidden = Boolean(entries.length);
    if (follow) log.scrollTop = log.scrollHeight;
  }

  async function refresh() {
    if (!active || !user() || loading || pending || document.hidden) return;
    const version = generation;
    loading = true;
    try {
      const updated = await request('relationship');
      if (version !== generation || pending) return;
      if (room?.pairId && room.pairId !== updated.pairId) clearDraft();
      room = updated;
      render();
    } catch (error) {
      if (version !== generation) return;
      if (error.status === 401 || error.status === 409) {
        room = undefined;
        clearDraft();
        render();
        void resession();
      }
      if (!room) status.textContent = error.status ? error.message : 'Conexão indisponível. Tentando novamente…';
    } finally {
      if (version === generation) loading = false;
    }
  }

  function clearDraft() {
    text.value = '';
    messageDraft = undefined;
  }

  async function act(action) {
    if (!active || !room?.linked || pending) return false;
    const version = ++generation;
    loading = false;
    pending = true;
    feedback.textContent = action.type === 'ask' ? 'A IA está preparando uma resposta…' : '';
    render();
    try {
      const updated = await request('relationship', { ...action, pairId: room.pairId });
      if (version !== generation) return false;
      room = updated;
      feedback.textContent = '';
      return true;
    } catch (error) {
      if (version === generation) feedback.textContent = error.status ? error.message : 'Conexão indisponível. Tente novamente.';
      return false;
    } finally {
      if (version === generation) {
        pending = false;
        render();
        void refresh();
      }
    }
  }

  function reset() {
    generation++;
    active = location.hash === '#casamenteiro';
    loading = pending = false;
    room = undefined;
    clearDraft();
    feedback.textContent = '';
    render();
    void refresh();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const value = text.value.trim();
    if (!value) return;
    if (messageDraft?.text !== value) messageDraft = { type: 'message', text: value, id: crypto.randomUUID() };
    const draft = messageDraft;
    if (await act(draft) && messageDraft === draft && text.value.trim() === value) clearDraft();
  });
  consent.addEventListener('click', () => void act({ type: 'consent', enabled: !room.approved }));
  ask.addEventListener('click', () => void act({ type: 'ask', latestId: room.messages.at(-1)?.id }));
  for (const topic of topics) topic.addEventListener('click', () => {
    if (!text.value.trim()) text.value = topic.textContent;
    text.focus();
  });
  window.addEventListener('hashchange', () => {
    if (active || location.hash === '#casamenteiro') reset();
  });
  document.addEventListener('visibilitychange', () => void refresh());
  window.setInterval(refresh, 3000);
  reset();
  return { reset };
}
