(() => {
  const get = id => document.getElementById(id);
  const dialog = get('game-dialog');
  const heading = get('game-play-title');
  const turn = get('game-turn');
  const prompt = get('game-prompt');
  const options = get('game-options');
  const feedback = get('game-feedback');
  const connection = get('game-connection');
  const roomLabel = get('game-room-label');
  const clock = get('game-clock');
  const resume = get('resume-game');
  const titles = { match: 'Na mesma página', talk: 'Papo a dois', clues: 'Passa a pista', quick: 'Pingue-pongue', vote: 'Encontro por voto' };
  const players = ['Eduardo', 'Stella'];
  const storageKey = 'stellardo.jogos.sala.v1';
  const roomsPath = '/api/games/rooms';
  let session = readSession();
  let state;
  let pollTimer;
  let generation = 0;
  let busy = false;
  let signature;
  let lastError = '';
  let pollEnabled = false;
  let clockTimer;
  let clockUntil = 0;
  let serverSeconds;

  function readSession() {
    try {
      const value = JSON.parse(sessionStorage.getItem(storageKey));
      return value?.code && value?.token ? value : null;
    } catch {
      return null;
    }
  }

  function saveSession(value) {
    session = value;
    resume.hidden = !value;
    try {
      if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
      else sessionStorage.removeItem(storageKey);
    } catch {
      // The current tab can still play when browser storage is unavailable.
    }
  }

  function button(label, action) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'game-option';
    element.textContent = label;
    element.addEventListener('click', action);
    return element;
  }

  function textForm(label, submitLabel, max, submit) {
    const form = document.createElement('form');
    form.className = 'game-input-form';
    const field = document.createElement('label');
    field.textContent = label;
    const input = document.createElement('input');
    input.required = true;
    input.maxLength = max;
    input.autocomplete = 'off';
    const confirm = document.createElement('button');
    confirm.type = 'submit';
    confirm.className = 'primary-button';
    confirm.textContent = submitLabel;
    field.append(input);
    form.append(field, confirm);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const text = input.value.trim();
      if (text) submit(text);
      else input.focus();
    });
    return form;
  }

  function show(title, status, question, controls = []) {
    heading.textContent = title;
    turn.textContent = status;
    prompt.textContent = question;
    prompt.hidden = !question;
    const focusedOption = options.contains(document.activeElement);
    options.replaceChildren(...controls);
    if (!dialog.open) dialog.showModal();
    if (focusedOption || !dialog.contains(document.activeElement)) {
      (options.querySelector('input, select, button') ?? get('close-game')).focus();
    }
  }

  function clearView() {
    generation++;
    pollEnabled = false;
    window.clearTimeout(pollTimer);
    stopClock();
    signature = undefined;
    state = undefined;
    roomLabel.hidden = true;
    clock.hidden = true;
    feedback.textContent = '';
    connection.textContent = '';
    lastError = '';
  }

  async function api(path, method, body, token) {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (method === 'POST') headers['Content-Type'] = 'application/json';
    const response = await window.stellardoCloud.fetch(roomsPath + path, {
      method, headers, body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
      signal: AbortSignal.timeout(5000)
    }, true);
    if (!(response.headers.get('content-type') || '').includes('application/json')) {
      throw new Error('Abra a prévia com o servidor de jogos ligado.');
    }
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error(result.error || 'Não foi possível acessar a sala.'), { status: response.status });
    return result;
  }

  function play(type, extra = {}) {
    return perform(() => api('/' + session.code + '/play', 'POST', { type, round: state.round, ...extra }, session.token));
  }

  async function perform(task) {
    if (busy) return;
    busy = true;
    const request = ++generation;
    feedback.textContent = '';
    try {
      const result = await task();
      if (!dialog.open || request !== generation) return;
      if (result.token) saveSession({ code: result.state.code, token: result.token });
      present(result.state ?? result);
      pollEnabled = true;
      schedulePoll(600);
    } catch (error) {
      if (!dialog.open || request !== generation) return;
      feedback.textContent = error.status ? error.message : 'Conexão indisponível. Confira a rede e tente novamente.';
      if (session && pollEnabled) schedulePoll(350);
    } finally {
      busy = false;
    }
  }

  function schedulePoll(delay) {
    window.clearTimeout(pollTimer);
    if (pollEnabled && dialog.open && session) pollTimer = window.setTimeout(sync, delay);
  }

  function stopClock() {
    window.clearInterval(clockTimer);
    clockTimer = undefined;
    serverSeconds = undefined;
  }

  function updateClock() {
    const seconds = Math.max(0, Math.ceil((clockUntil - performance.now()) / 1000));
    clock.textContent = seconds + ' s';
    if (seconds === 0 && clockTimer !== undefined) {
      window.clearInterval(clockTimer);
      clockTimer = undefined;
      schedulePoll(0);
    }
  }

  async function sync() {
    if (!pollEnabled || !session || !dialog.open) return;
    if (busy) return schedulePoll(350);
    const request = generation;
    try {
      const result = await api('/' + session.code, 'GET', undefined, session.token);
      if (request !== generation || !dialog.open) return;
      connection.textContent = '';
      lastError = '';
      present(result);
    } catch (error) {
      if (request !== generation || !dialog.open) return;
      if (error.status === 401 || error.status === 404) {
        saveSession(null);
        clearView();
        show('Jogos a dois', 'Sala indisponível', error.message, [button('Entrar com código', openJoin)]);
        return;
      }
      if (lastError !== 'offline') {
        lastError = 'offline';
        connection.textContent = 'Reconectando à sala…';
      }
    } finally {
      if (request === generation) schedulePoll(lastError ? 1800 : 650);
    }
  }

  function openCreate(mode) {
    clearView();
    const label = document.createElement('label');
    label.className = 'game-profile';
    label.textContent = 'Você está jogando como';
    const selector = document.createElement('select');
    selector.append(...players.map(name => new Option(name, name)));
    label.append(selector);
    show(titles[mode], 'Criar uma sala', 'Abra o Stellardo no outro celular e use o código da sala para entrar.', [
      label, button('Criar sala', () => perform(() => api('', 'POST', { mode, profile: selector.value })))
    ]);
  }

  function openJoin() {
    clearView();
    show('Entrar em uma sala', '', 'Use o código exibido no celular de quem criou a sala.', [
      textForm('Código da sala', 'Entrar na sala', 9, value => {
        const code = value.toUpperCase().replace(/[-\s]/g, '');
        if (!/^[A-Z2-9]{8}$/.test(code)) {
          feedback.textContent = 'O código tem oito caracteres.';
          return;
        }
        perform(() => api('/' + code + '/join', 'POST'));
      })
    ]);
  }

  function openResume() {
    clearView();
    show('Jogos a dois', '', 'Conectando à sua sala…', [button('Tentar novamente', openResume)]);
    pollEnabled = true;
    schedulePoll(0);
  }

  function handleStatus(status, question, controls) {
    show(titles[state.mode], status, question, controls);
  }

  function waitingRoom() {
    const code = state.code;
    const formatted = code.slice(0, 4) + '-' + code.slice(4);
    const invitation = document.createElement('output');
    invitation.className = 'game-code';
    invitation.setAttribute('aria-label', 'Código da sala');
    invitation.textContent = formatted;
    const copy = button('Copiar código', async () => {
      try {
        await navigator.clipboard.writeText(formatted);
        feedback.textContent = 'Código copiado.';
      } catch {
        feedback.textContent = 'Digite este código no outro celular: ' + formatted + '.';
      }
    });
    handleStatus('Esperando ' + state.partner, 'No outro celular, abra Jogos a dois, toque em “Entrar com código” e informe:', [invitation, copy]);
  }

  function nextControls() {
    return state.ready[state.self] ? [] : [button('Pronto para continuar', () => play('next'))];
  }

  function finish(result) {
    const controls = state.host ? [button('Jogar de novo', () => play('again'))] : [];
    controls.push(button('Voltar aos jogos', () => dialog.close()));
    handleStatus('Fim da partida', result, controls);
  }

  function match() {
    const round = 'Rodada ' + (state.round + 1) + ' de 3';
    if (state.phase === 'done') return finish(state.score + ' de 3 respostas em comum.');
    if (state.phase === 'reveal') {
      const same = state.answers[0] === state.answers[1];
      const status = state.ready[state.self] ? 'Esperando ' + state.partner : round + ' · ' + (same ? 'Mesma escolha!' : 'Escolhas diferentes');
      return handleStatus(status, 'Eduardo · ' + state.answers[0] + ' / Stella · ' + state.answers[1], nextControls());
    }
    const options = state.own === null ? state.options.map((label, choice) => button(label, () => play('choice', { choice }))) : [];
    handleStatus(round + (state.own === null ? ' · Sua escolha' : ' · Esperando ' + state.partner), state.prompt, options);
  }

  function talk() {
    if (state.phase === 'done') return finish('Vocês chegaram à última carta.');
    const yours = state.turn === state.self;
    handleStatus(yours ? 'Sua vez de responder' : 'Vez de ' + state.partner, state.prompt, yours ? [button('Próxima carta', () => play('next'))] : []);
  }

  function hintHistory() {
    const list = document.createElement('ol');
    list.className = 'game-history';
    state.clues.forEach((clue, index) => {
      const item = document.createElement('li');
      item.textContent = clue + (state.attempts[index] ? ' · Palpite: ' + state.attempts[index] : '');
      list.append(item);
    });
    return list;
  }

  function clues() {
    if (state.phase === 'done') return finish(state.score + ' de 4 palavras adivinhadas.');
    const controls = state.clues.length ? [hintHistory()] : [];
    if (state.phase === 'reveal') {
      return handleStatus(state.hit ? 'Palavra adivinhada!' : 'Palavra revelada', 'A palavra era ' + state.word + '.', [...controls, ...nextControls()]);
    }
    const isReader = state.reader === state.self;
    const needsClue = state.clues.length === state.attempts.length;
    if (isReader && needsClue) {
      controls.push(textForm('Próxima pista', 'Enviar pista', 80, text => play('hint', { text })));
      controls.push(button('Passar palavra', () => play('pass')));
    }
    if (!isReader && !needsClue) controls.push(textForm('Seu palpite', 'Enviar palpite', 50, text => play('guess', { text })));
    const status = 'Rodada ' + (state.round + 1) + ' de 4 · ' + (isReader ? 'Você dá as pistas' : state.partner + ' dá as pistas');
    const question = isReader ? 'Palavra secreta: ' + state.word : needsClue ? 'Aguardando a próxima pista.' : 'O que pode ser?';
    handleStatus(status, question, controls);
  }

  function quick() {
    if (state.phase === 'done') return finish(state.score + (state.score === 1 ? ' resposta inédita' : ' respostas inéditas') + ' em 30 segundos.');
    if (state.phase === 'ready') {
      return handleStatus(state.host ? 'Prontos para começar?' : 'Esperando ' + state.partner + ' iniciar', state.prompt,
        state.host ? [button('Iniciar 30 segundos', () => play('start'))] : []);
    }
    const yours = state.turn === state.self;
    const controls = yours ? [
      textForm('Sua resposta', 'Enviar resposta', 55, text => play('answer', { text })),
      button('Passar a vez', () => play('pass'))
    ] : [];
    if (state.answers.length) {
      const previous = document.createElement('p');
      previous.className = 'muted';
      previous.textContent = 'Últimas respostas: ' + state.answers.slice(-3).join(' · ');
      controls.push(previous);
    }
    handleStatus((yours ? 'Sua vez' : 'Vez de ' + state.partner) + ' · ' + state.score + ' pontos', state.prompt, controls);
  }

  function vote() {
    if (state.phase === 'done') {
      return finish((state.winners.length === 1 ? 'O plano favorito de vocês: ' : 'Empate entre: ') + state.winners.join(' · '));
    }
    const rank = state.own.length;
    if (rank === 3) return handleStatus('Votos enviados', 'Esperando as escolhas de ' + state.partner + '.', []);
    const order = ['primeira', 'segunda', 'terceira'][rank];
    const buttons = state.options.map((label, choice) => [label, choice])
      .filter(([, choice]) => !state.own.includes(choice))
      .map(([label, choice]) => button(label, () => play('vote', { choice, rank })));
    handleStatus('Escolha ' + (rank + 1) + ' de 3', 'Qual é sua ' + order + ' opção?', buttons);
  }

  const screens = { match, talk, clues, quick, vote };

  function present(result) {
    state = result;
    const { seconds, ...view } = state;
    clock.hidden = state.mode !== 'quick' || state.phase !== 'playing';
    if (clock.hidden) {
      stopClock();
      clock.textContent = '';
    } else if (seconds !== serverSeconds) {
      serverSeconds = seconds;
      clockUntil = performance.now() + seconds * 1000;
      if (clockTimer === undefined) clockTimer = window.setInterval(updateClock, 200);
      updateClock();
    }
    const nextSignature = JSON.stringify(view);
    if (signature === nextSignature) return;
    signature = nextSignature;
    roomLabel.hidden = false;
    roomLabel.textContent = 'Sala ' + state.code.slice(0, 4) + '-' + state.code.slice(4) + ' · Você joga como ' + state.profile;
    if (state.phase === 'waiting') waitingRoom();
    else screens[state.mode]();
  }

  get('join-game').addEventListener('click', openJoin);
  resume.addEventListener('click', openResume);
  resume.hidden = !session;
  for (const element of document.querySelectorAll('[data-game]')) {
    element.addEventListener('click', () => openCreate(element.dataset.game));
  }
  window.addEventListener('focus', () => schedulePoll(0));
  window.addEventListener('pageshow', () => schedulePoll(0));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) schedulePoll(0);
  });
  dialog.addEventListener('close', clearView);
})();
