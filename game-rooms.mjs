import { randomBytes, randomInt } from 'node:crypto';

const names = ['Eduardo', 'Stella'];
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const lifetime = 4 * 60 * 60 * 1000;
const roundLength = 30_000;
const cards = {
  match: [
    ['Um domingo sem compromissos começa com…', 'Café demorado', 'Passeio sem roteiro', 'Filme no sofá'],
    ['O que deixaria a casa mais com a cara de vocês?', 'Um canto de plantas', 'Um mural de lembranças', 'Uma cozinha sempre cheirosa'],
    ['Que surpresa vocês mais gostariam de receber?', 'Um bilhete escondido', 'Um jantar preparado em casa', 'Um passeio planejado'],
    ['Que trilha sonora combina com a casa?', 'Uma playlist para dançar', 'Música tranquila', 'A playlist que já temos'],
    ['Qual plano parece mais gostoso para o próximo mês?', 'Aprender algo juntos', 'Conhecer um lugar novo', 'Criar uma tradição em casa']
  ],
  talk: [
    'O que a outra pessoa faz no dia a dia que te ajuda mais do que ela imagina?',
    'Qual lembrança de vocês merece virar o nome de uma playlist?',
    'Que pequeno ritual vocês gostariam de criar na casa?',
    'Escolham um dia comum que foi especial. O que vocês lembram dele?',
    'Qual tarefa de casa vocês podiam transformar numa competição boba?',
    'Façam um plano para um encontro em casa que caiba numa hora.'
  ],
  clues: ['Chaveiro', 'Varal', 'Panqueca', 'Cafeteira', 'Guarda-chuva', 'Almofada', 'Mochila', 'Abajur'],
  quick: ['Coisas que cabem numa mochila', 'Comidas de café da manhã', 'Coisas que fazem barulho em casa', 'Objetos encontrados na cozinha', 'Lugares para passear a pé', 'Coisas que deixam a casa mais aconchegante'],
  vote: ['Café da manhã fora de casa', 'Noite de jogos com petiscos', 'Piquenique ao pôr do sol', 'Cozinhar um prato novo juntos', 'Passeio sem roteiro', 'Cinema em casa com filme surpresa']
};
const limits = { match: 3, clues: 4, talk: 6 };
const rooms = new Map();
const problem = (status, message) => Object.assign(new Error(message), { status });
const invalidMove = () => problem(409, 'A sala mudou. Confira a rodada atual.');
const normalized = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const secret = () => randomBytes(24).toString('base64url');

function freshState(room) {
  return {
    phase: !room.tokens.every(Boolean) ? 'waiting' : room.mode === 'quick' ? 'ready' : 'playing',
    round: 0, turn: room.host, start: randomInt(cards[room.mode].length), score: 0, selected: [[], []],
    clues: [], attempts: [], answers: [], ready: [false, false], deadline: 0
  };
}

function findRoom(code, store) {
  const room = store.get(code);
  if (!room || room.expires <= Date.now()) {
    store.delete(code);
    throw problem(404, 'Sala inexistente ou expirada. Peça um novo código.');
  }
  return room;
}

export function createRoom({ mode, profile }, store = rooms, user) {
  if (!Object.hasOwn(cards, mode) || (!user && !names.includes(profile))) throw problem(400, 'Escolha um jogo válido.');
  for (const [code, room] of store) if (room.expires <= Date.now()) store.delete(code);
  if (store.size >= 200) throw problem(503, 'Não há espaço para outra sala agora.');
  let code;
  do {
    code = [...randomBytes(8)].map(byte => alphabet[byte & 31]).join('');
  } while (store.has(code));
  const host = user ? 0 : names.indexOf(profile);
  const token = secret();
  const tokens = [null, null];
  tokens[host] = token;
  const room = { code, mode, host, tokens, expires: Date.now() + lifetime,
    ...(user && { players: [{ id: user.id, name: user.name }, null] }) };
  room.state = freshState(room);
  store.set(code, room);
  return { token, state: project(room, host) };
}

export function joinRoom(code, store = rooms, user) {
  const room = findRoom(code, store);
  if (room.players) {
    if (!user) throw problem(401, 'Entre na sua conta para participar.');
    if (room.players.some(person => person?.id === user.id)) throw problem(409, 'Sua conta já está nesta sala.');
  }
  if (room.tokens.every(Boolean)) throw problem(409, 'Esta sala já tem dois participantes.');
  const guest = 1 - room.host;
  const token = secret();
  room.tokens[guest] = token;
  if (room.players) room.players[guest] = { id: user.id, name: user.name };
  room.state = freshState(room);
  return { token, state: project(room, guest) };
}

function player(room, token, user) {
  const index = room.tokens.indexOf(token);
  if (!token || index < 0 || (room.players && room.players[index]?.id !== user?.id)) {
    throw problem(401, 'Seu acesso a esta sala expirou.');
  }
  return index;
}

function finishClock(state) {
  if (state.phase === 'playing' && Date.now() >= state.deadline) state.phase = 'done';
}

function clueTurn(room) {
  return (room.host + room.state.round) % 2;
}

function currentCard(room) {
  const { mode, state } = room;
  return cards[mode][(state.start + state.round) % cards[mode].length];
}

function voteResult(selected) {
  const scores = new Map();
  for (const votes of selected) votes.forEach((idea, rank) => scores.set(idea, (scores.get(idea) ?? 0) + 3 - rank));
  const best = Math.max(...scores.values());
  return [...scores].filter(([, total]) => total === best).map(([idea]) => cards.vote[idea]);
}

function project(room, self) {
  const { mode, state } = room;
  if (mode === 'quick') finishClock(state);
  const common = {
    code: room.code, mode, self, profile: room.players ? room.players[self]?.name : names[self],
    partner: room.players ? room.players[1 - self]?.name ?? null : names[1 - self], host: room.host === self,
    phase: state.phase, round: state.round, turn: state.turn, score: state.score, ready: state.ready
  };
  if (state.phase === 'waiting') return common;
  if (mode === 'match') {
    const [prompt, ...options] = currentCard(room);
    const revealed = state.phase === 'reveal';
    return { ...common, prompt, options, own: state.selected[self][0] ?? null, answers: revealed ? state.selected.map(choices => options[choices[0]]) : null };
  }
  if (mode === 'talk') return { ...common, prompt: currentCard(room) };
  if (mode === 'clues') {
    const reader = clueTurn(room);
    return { ...common, reader, clues: state.clues, attempts: state.attempts,
      word: self === reader || state.phase === 'reveal' ? currentCard(room) : null, hit: state.hit };
  }
  if (mode === 'quick') {
    return { ...common, prompt: currentCard(room), answers: state.answers.map(answer => answer.label),
      seconds: Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000)) };
  }
  return { ...common, options: cards.vote, own: state.selected[self], winners: state.phase === 'done' ? voteResult(state.selected) : null };
}

export function readRoom(code, token, store = rooms, user) {
  const room = findRoom(code, store);
  return project(room, player(room, token, user));
}

function requireTurn(condition) {
  if (!condition) throw invalidMove();
}

function cleanText(value, max) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > max || !normalized(text)) throw problem(400, 'Digite uma resposta válida.');
  return text;
}

function nextRound(room, self) {
  const { state, mode } = room;
  requireTurn(state.phase === 'reveal' && !state.ready[self]);
  state.ready[self] = true;
  if (state.ready.every(Boolean)) {
    if (state.round + 1 === limits[mode]) {
      state.phase = 'done';
      return;
    }
    state.round++;
    state.phase = 'playing';
    state.ready = [false, false];
    state.selected = [[], []];
    state.clues = [];
    state.attempts = [];
    state.hit = false;
  }
}

function playMatch(room, self, move) {
  const { state } = room;
  const choice = move.choice;
  requireTurn(move.type === 'choice' && state.phase === 'playing' && !state.selected[self].length);
  if (!Number.isInteger(choice) || choice < 0 || choice >= 3) throw problem(400, 'Escolha uma das opções.');
  state.selected[self].push(choice);
  if (state.selected.every(choices => choices.length)) {
    if (state.selected[0][0] === state.selected[1][0]) state.score++;
    state.phase = 'reveal';
  }
}

function playClues(room, self, move) {
  const { state } = room;
  requireTurn(state.phase === 'playing');
  const isReader = clueTurn(room) === self;
  const needsClue = state.clues.length === state.attempts.length;
  if (move.type === 'pass') {
    requireTurn(isReader && needsClue);
    state.hit = false;
    state.phase = 'reveal';
  } else if (isReader) {
    requireTurn(move.type === 'hint' && needsClue && state.clues.length < 3);
    const clue = cleanText(move.text, 80);
    if (normalized(clue).includes(normalized(currentCard(room)))) throw problem(400, 'A pista precisa manter a palavra em segredo.');
    state.clues.push(clue);
  } else {
    requireTurn(move.type === 'guess' && !needsClue);
    const guess = cleanText(move.text, 50);
    state.attempts.push(guess);
    state.hit = normalized(guess) === normalized(currentCard(room));
    if (state.hit) state.score++;
    if (state.hit || state.attempts.length === 3) state.phase = 'reveal';
  }
}

function playQuick(room, self, move) {
  const { state } = room;
  finishClock(state);
  if (move.type === 'start') {
    requireTurn(state.phase === 'ready' && self === room.host);
    state.deadline = Date.now() + roundLength;
    state.phase = 'playing';
    return;
  }
  requireTurn(state.phase === 'playing' && self === state.turn && ['answer', 'pass'].includes(move.type));
  if (move.type === 'answer') {
    const label = cleanText(move.text, 55);
    const key = normalized(label);
    if (state.answers.some(answer => answer.key === key)) throw problem(400, 'Essa resposta já valeu ponto. Tente outra.');
    state.answers.push({ label, key });
    state.score++;
  }
  state.turn = 1 - self;
  state.round++;
}

function playVote(room, self, move) {
  const votes = room.state.selected[self];
  requireTurn(move.type === 'vote' && room.state.phase === 'playing' && votes.length === move.rank && votes.length < 3);
  const idea = move.choice;
  if (!Number.isInteger(idea) || idea < 0 || idea >= cards.vote.length || votes.includes(idea)) throw problem(400, 'Escolha outra ideia.');
  votes.push(idea);
  if (room.state.selected.every(selection => selection.length === 3)) room.state.phase = 'done';
}

export function playRoom(code, token, move, store = rooms, user) {
  const room = findRoom(code, store);
  const self = player(room, token, user);
  const { state, mode } = room;
  requireTurn(state.phase !== 'waiting' && move.round === state.round);
  if (move.type === 'again') {
    requireTurn(state.phase === 'done' && self === room.host);
    room.state = freshState(room);
  } else if (move.type === 'next' && ['match', 'clues'].includes(mode)) {
    nextRound(room, self);
  } else if (mode === 'match') {
    playMatch(room, self, move);
  } else if (mode === 'talk') {
    requireTurn(move.type === 'next' && state.phase === 'playing' && state.turn === self);
    if (state.round + 1 === limits.talk) state.phase = 'done';
    else {
      state.round++;
      state.turn = 1 - self;
    }
  } else if (mode === 'clues') {
    playClues(room, self, move);
  } else if (mode === 'quick') {
    playQuick(room, self, move);
  } else {
    playVote(room, self, move);
  }
  return project(room, self);
}
