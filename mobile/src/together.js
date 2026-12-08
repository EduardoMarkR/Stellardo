import React, { useEffect, useRef, useState } from 'react';
import { Alert, Share, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import * as SecureStore from 'expo-secure-store';
import { randomUUID } from 'expo-crypto';
import Svg, { Path, Rect } from 'react-native-svg';
import qrcode from 'qrcode-generator';
import { matchRecipes } from '../../recipes.mjs';
import { ingredientInfo, meals, planFitWeek } from '../../fit-menu.mjs';
import { useRecords } from './records';
import { Button, Card, Choices, Copy, Field, Form, Row, Status, Title, field, isoDate, money, monthField, option, useResource } from './ui';

function QR({ text }) {
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  let drawing = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (code.isDark(y, x)) drawing += 'M' + x + ' ' + y + 'h1v1h-1z';
  return <Svg accessibilityLabel="QR code do convite" width={176} height={176} viewBox={[-4, -4, size + 8, size + 8].join(' ')}>
    <Rect x={-4} y={-4} width={size + 8} height={size + 8} fill="white" /><Path d={drawing} fill="#261a38" />
  </Svg>;
}

const normalCode = value => value.trim().toUpperCase().replace(/^STELLARDO:/, '').replaceAll('-', '');
const inviteField = field('code', 'Código do convite', { autoCapitalize: 'characters', maxLength: 24, required: true });

export function Shared({ api, open }) {
  const resource = useResource(api, 'couple', 9000);
  const [code, setCode] = useState('');
  const [camera, setCamera] = useState(false);
  const [permission, askCamera] = useCameraPermissions();
  const [message, setMessage] = useState('');
  const scanning = useRef(false);
  if (!resource.data) return <Status resource={resource} />;
  const pair = resource.data;
  async function accept(value) {
    const clean = normalCode(value);
    if (!/^[A-Z2-9]{8}$/.test(clean)) throw new Error('Informe um código Stellardo de 8 caracteres.');
    await resource.write({ type: 'accept', code: clean });
    setCode('');
  }
  async function scan(event) {
    if (scanning.current) return;
    scanning.current = true;
    setCamera(false);
    try { await accept(event.data); }
    catch (error) { setMessage(error.message); }
  }
  async function enableCamera() {
    try {
      if (!permission?.granted && !(await askCamera()).granted) {
        setMessage('Sem permissão de câmera. Você ainda pode digitar o código.');
        return;
      }
      scanning.current = false;
      setCamera(true);
    } catch (error) { setMessage(error.message); }
  }
  return <>
    <Status resource={resource} />{!!message && <Copy>{message}</Copy>}
    {pair.partner ? <>
      <Card><Copy strong>Conta vinculada com {pair.partner.name}</Copy>
        <Row><Button label="Despesas do casal" onPress={() => open('household')} />
          <Button label="Desvincular" secondary onPress={() => Alert.alert('Desvincular as contas?', 'Os registros compartilhados ficarão arquivados.',
            [{ text: 'Cancelar', style: 'cancel' }, { text: 'Desvincular', style: 'destructive',
              onPress: () => resource.write({ type: 'unlink' }).catch(error => setMessage(error.message)) }])} /></Row>
      </Card><Title small>Lançamentos compartilhados</Title>
      {!pair.shared.length && <Copy>Compartilhe receitas e despesas pela Carteira.</Copy>}
      {pair.shared.map(item => <Card key={item.id}><Copy strong>{item.name} · {money(item.amount)}</Copy><Copy>{item.owner} · {item.date}</Copy></Card>)}
    </> : <>
      <Card><Title small>Convidar a outra pessoa</Title><Copy>O código vale por 24 horas. A outra pessoa deve usar a própria conta.</Copy>
        <Button label={code ? 'Gerar outro convite' : 'Gerar código e QR'} onPress={async () => {
          try { setCode((await resource.write({ type: 'invite' })).code); } catch (error) { setMessage(error.message); }
        }} />
        {!!code && <><Copy strong>{code}</Copy><QR text={'stellardo:' + code} /><Row>
          <Button label="Copiar código" secondary onPress={() => Clipboard.setStringAsync(code)} />
          <Button label="Compartilhar código" secondary onPress={() => Share.share({ message: 'Convite Stellardo: ' + code })} />
        </Row></>}
      </Card>
      <Card><Title small>Aceitar convite</Title>
        {camera ? <><CameraView style={{ height: 260 }} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={scan} />
          <Button label="Fechar câmera" secondary onPress={() => setCamera(false)} /></> :
          <><Form fields={[inviteField]} label="Vincular contas" onSubmit={value => accept(value.code)} />
            <Button label="Ler QR com a câmera" secondary onPress={enableCamera} /></>}
      </Card>
    </>}
  </>;
}

export function Cooking() {
  const [result, setResult] = useState(null);
  return <>
    <Card><Form fields={[field('ingredients', 'Ingredientes disponíveis', { required: true, multiline: true, placeholder: 'Separe por vírgula ou use uma linha por ingrediente' }),
      field('staples', 'Tenho azeite e sal', { options: [option('yes', 'Sim'), option('no', 'Não')] })]} initial={{ staples: 'no' }}
    label="Encontrar receitas" onSubmit={value => setResult(matchRecipes(value.ingredients, value.staples === 'yes'))} /></Card>
    {result && !result.choices.length && <Copy>Nenhuma receita encontrada para esses ingredientes.</Copy>}
    {!!result?.unrecognized.length && <Copy>Ingredientes não identificados · {result.unrecognized.join(', ')}</Copy>}
    {result?.choices.map(recipe => <Card key={recipe.title}><Title small>{recipe.title}</Title><Copy>{recipe.minutes} min · Para duas pessoas</Copy>
      {recipe.items.map(item => <Copy key={item.id}>{item.name} · {item.amount}{item.available ? '' : ' · falta'}</Copy>)}
      {recipe.steps.map(([who, what], index) => <Copy key={index}>{who} · {what}</Copy>)}
    </Card>)}
  </>;
}

export function Fit({ api, open }) {
  const resource = useRecords(api);
  const [selection, setSelection] = useState(null);
  const [plan, setPlan] = useState(null);
  const [detail, setDetail] = useState(null);
  const [message, setMessage] = useState('');
  const [variation, setVariation] = useState(0);
  const [saving, setSaving] = useState(false);
  const personal = resource.data?.records.care.value.allergies;
  const partner = resource.data?.partnerCare?.allergies;
  function make(values, change) {
    setPlan(planFitWeek({ ...values, variation: change }));
    setSelection(values);
    setVariation(change);
    setDetail(null);
    setMessage('');
  }
  async function addList() {
    if (saving) return;
    if (!resource.data?.pairId) return open('shared');
    setSaving(true);
    try {
      const list = { id: randomUUID(), name: 'Casal Fit · ' + isoDate(), items: plan.shopping.map(item => ({
        id: randomUUID(), name: item.name, quantity: String(item.amount) + ' ' + item.unit, done: false,
      })) };
      await resource.save('market', [...resource.data.records.market.value, list]);
      setMessage('Lista salva no mercado.');
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }
  return <>
    <Card><Copy>Cardápio para duas pessoas, com café da manhã, almoço e jantar.</Copy>
      <Form key={String(Boolean(resource.data))} fields={[
        field('avoided', 'Alimentos que vocês não comem', { multiline: true, placeholder: 'Separe os itens por vírgula' }),
        field('allergies', 'Alergias e restrições', { multiline: true, placeholder: 'Separe os itens por vírgula' }),
      ]} initial={{ allergies: [personal, partner].filter(Boolean).join(', ') }} label="Gerar cardápio semanal" onSubmit={values => make(values, 0)} />
    </Card>
    {plan && <>
      {[...plan.unknown.avoided, ...plan.unknown.allergies].length > 0 &&
        <Copy error>Revise estes itens antes de gerar o cardápio · {[...plan.unknown.avoided, ...plan.unknown.allergies].join(', ')}</Copy>}
      {!!plan.unavailable.length && <Copy>Sem opções para {plan.unavailable.join(', ')} com as restrições informadas.</Copy>}
      {!!plan.week.length && <Button label="Gerar outra combinação" secondary onPress={() => make(selection, variation + 1)} />}
      {plan.week.map(({ day, recipes }) => <Card key={day}><Title small>{day}</Title>
        {recipes.map((recipe, index) => recipe ? <Button key={meals[index].id} label={meals[index].label + ' · ' + recipe.title} secondary
          onPress={() => setDetail(detail?.day === day && detail?.index === index ? null : { day, index })} /> : null)}
        {detail?.day === day && (() => {
          const recipe = recipes[detail.index];
          return <View><Copy strong>{recipe.title}</Copy>{recipe.items.map(({ id, amount }) =>
            <Copy key={id}>{ingredientInfo(id).name} · {amount} {ingredientInfo(id).unit}</Copy>)}
          {recipe.steps.map((step, index) => <Copy key={index}>{index + 1}. {step}</Copy>)}</View>;
        })()}
      </Card>)}
      {!!plan.shopping.length && <Card><Title small>Lista de compras</Title>
        {plan.shopping.map(item => <Copy key={item.id}>{item.name} · {item.amount} {item.unit}</Copy>)}
        <Button label="Salvar na lista de mercado" onPress={addList} disabled={saving || !resource.data} />
        {!!message && <Copy>{message}</Copy>}
      </Card>}
    </>}
  </>;
}

const gameList = [
  option('match', 'Sintonia'), option('talk', 'Perguntas a dois'), option('clues', 'Pistas'),
  option('quick', 'Duelo relâmpago'), option('vote', 'Ideias de encontro'),
];

export function Games({ api, user }) {
  const [room, setRoom] = useState(null);
  const [mode, setMode] = useState('match');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const latest = useRef(0);
  const lock = useRef(false);
  const roomCode = room?.state.code;
  const token = room?.token;
  const key = 'stellardo.game.' + user.id;
  async function join(result) {
    await SecureStore.setItemAsync(key, JSON.stringify({ code: result.state.code, token: result.token }));
    setRoom(result);
  }
  async function resume() {
    try {
      const saved = JSON.parse(await SecureStore.getItemAsync(key));
      if (!saved) { setError('Nenhuma sala anterior disponível.'); return; }
      const state = await api('games/rooms/' + saved.code, undefined, saved.token);
      setRoom({ token: saved.token, state });
      setError('');
    } catch (cause) { setError(cause.message); }
  }
  useEffect(() => {
    if (!roomCode || !token) return;
    const timer = setInterval(async () => {
      if (lock.current) return;
      const id = ++latest.current;
      try {
        const state = await api('games/rooms/' + roomCode, undefined, token);
        if (id === latest.current) setRoom({ token, state });
      } catch (cause) { if (id === latest.current) setError(cause.message); }
    }, 2200);
    return () => { clearInterval(timer); ++latest.current; };
  }, [api, roomCode, token]);
  async function move(type, values = {}) {
    if (lock.current) return;
    lock.current = true;
    ++latest.current;
    setBusy(true);
    setError('');
    try {
      const state = await api('games/rooms/' + roomCode + '/play', { ...values, type, round: room.state.round }, token);
      setRoom({ token, state });
      if (values.text) setDraft('');
    } catch (cause) { setError(cause.message); }
    finally { lock.current = false; setBusy(false); }
  }
  if (!room) return <>
    {!!error && <Copy error>{error}</Copy>}
    <Card><Copy>Criem uma sala e joguem cada um no seu celular.</Copy>
      <Choices value={mode} options={gameList} onChange={setMode} />
      <Form fields={[field('profile', 'Seu perfil', { options: ['Eduardo', 'Stella'], required: true })]}
        initial={{ profile: /stella/i.test(user.name) ? 'Stella' : 'Eduardo' }} label="Criar sala"
        onSubmit={async values => join(await api('games/rooms', { mode, ...values }))} />
      <Button label="Retomar sala" secondary onPress={resume} />
    </Card>
    <Card><Title small>Entrar em uma sala</Title><Form fields={[field('code', 'Código da sala', { required: true, autoCapitalize: 'characters', maxLength: 12 })]}
      label="Entrar no jogo" onSubmit={async values => {
        const code = normalCode(values.code);
        if (!/^[A-Z2-9]{8}$/.test(code)) throw new Error('Informe o código de 8 caracteres da sala.');
        await join(await api('games/rooms/' + code + '/join', {}));
      }} /></Card>
  </>;
  const state = room.state;
  const role = state.turn === state.self;
  const isReader = state.reader === state.self;
  const needsClue = state.clues?.length === state.attempts?.length;
  return <>
    {!!error && <Copy error>{error}</Copy>}
    <Card><Title small>{gameList.find(item => item.value === state.mode)?.label}</Title><Copy strong>Sala {state.code}</Copy>
      <Row><Button label="Compartilhar código" secondary onPress={() => Share.share({ message: 'Sala Stellardo: ' + state.code })} />
        <Button label="Voltar ao menu" secondary onPress={() => { setRoom(null); setDraft(''); setError(''); }} disabled={busy} /></Row></Card>
    {state.phase === 'waiting' ? <Copy>Aguardando a outra pessoa entrar.</Copy> : <Card>
      {!!state.prompt && <Copy strong>{state.prompt}</Copy>}
      {state.mode === 'match' && state.phase === 'playing' && (state.own === null ?
        state.options.map((label, index) => <Button key={label} label={label} disabled={busy} onPress={() => move('choice', { choice: index })} />) :
        <Copy>Resposta registrada. Aguardem a outra escolha.</Copy>)}
      {state.mode === 'match' && state.answers && <Copy>Respostas · {state.answers.join(' / ')}</Copy>}
      {state.mode === 'talk' && state.phase === 'playing' && (role ?
        <Button label="Próxima pergunta" disabled={busy} onPress={() => move('next')} /> : <Copy>Vez da outra pessoa.</Copy>)}
      {state.mode === 'clues' && <>
        {!!state.word && <Copy strong>Palavra · {state.word}</Copy>}
        {state.clues.map((clue, index) => <Copy key={index}>Pista {index + 1} · {clue}{state.attempts[index] ? ' / ' + state.attempts[index] : ''}</Copy>)}
        {state.phase === 'playing' && (isReader === needsClue ? <>
          <Field label={isReader ? 'Sua pista' : 'Sua tentativa'} value={draft} onChangeText={setDraft} maxLength={isReader ? 80 : 50} />
          <Button label="Enviar" disabled={busy || !draft.trim()} onPress={() => move(isReader ? 'hint' : 'guess', { text: draft })} />
          {isReader && <Button label="Passar a rodada" secondary onPress={() => move('pass')} disabled={busy} />}
        </> : <Copy>Vez da outra pessoa.</Copy>)}
      </>}
      {state.mode === 'quick' && <>
        {state.phase === 'ready' && (state.host ? <Button label="Começar 30 segundos" disabled={busy} onPress={() => move('start')} /> :
          <Copy>Aguardando quem criou a sala começar.</Copy>)}
        {state.phase === 'playing' && <Copy>{state.seconds} segundos</Copy>}
        {state.phase === 'playing' && (role ? <>
          <Field label="Sua resposta" value={draft} onChangeText={setDraft} maxLength={55} />
          <Row><Button label="Enviar" onPress={() => move('answer', { text: draft })} disabled={busy || !draft.trim()} />
            <Button label="Passar a vez" secondary onPress={() => move('pass')} disabled={busy} /></Row>
        </> : <Copy>Vez da outra pessoa.</Copy>)}
        {!!state.answers?.length && <Copy>{state.answers.join(' · ')}</Copy>}
      </>}
      {state.mode === 'vote' && state.phase === 'playing' && (state.own.length < 3 ? <>
        <Copy>Escolha {state.own.length + 1} de 3</Copy>
        {state.options.map((label, index) => <Button key={label} label={label} disabled={busy || state.own.includes(index)}
          onPress={() => move('vote', { choice: index, rank: state.own.length })} />)}
      </> : <Copy>Aguardando os votos da outra pessoa.</Copy>)}
      {!!state.winners?.length && <Copy strong>{state.winners.join(' · ')}</Copy>}
      {state.phase === 'reveal' && <Button label={state.ready[state.self] ? 'Aguardando a outra pessoa' : 'Próxima rodada'}
        disabled={busy || state.ready[state.self]} onPress={() => move('next')} />}
      {state.phase === 'done' && <><Copy strong>Jogo concluído{['match', 'clues', 'quick'].includes(state.mode) ? ' · ' + state.score + ' ponto(s)' : ''}</Copy>
        {state.host && <Button label="Jogar novamente" onPress={() => move('again')} disabled={busy} />}</>}
    </Card>}
  </>;
}

function Relationship({ api, open }) {
  const resource = useResource(api, 'relationship', 6000);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  if (!resource.data) return <Status resource={resource} />;
  const room = resource.data;
  if (!room.linked) return <Card><Copy>Vincule as contas para abrir a conversa do casal.</Copy>
    <Button label="Abrir Compartilhados" onPress={() => open('shared')} /></Card>;
  const submit = values => resource.write({ ...values, pairId: room.pairId });
  const last = room.messages.at(-1);
  const consent = () => submit({ type: 'consent', enabled: !room.approved }).catch(cause => setError(cause.message));
  return <>
    <Status resource={resource} />{!!error && <Copy error>{error}</Copy>}
    <Card><Title small>Chat Casamenteiro</Title><Copy>{room.available ?
      'A IA só recebe trechos da conversa quando os dois permitem e alguém solicita uma resposta.' : 'A IA está indisponível neste servidor. A conversa entre vocês continua disponível.'}</Copy>
      {(room.available || room.approved) && <Row>
        <Button label={room.approved ? 'Retirar autorização' : 'Autorizar respostas da IA'} secondary onPress={consent} />
        {room.available && <Button label="Pedir resposta da IA" disabled={!room.approved || !room.partnerApproved || !last || last.ai}
          onPress={() => submit({ type: 'ask', latestId: last.id }).catch(cause => setError(cause.message))} />}
      </Row>}
    </Card>
    {room.messages.map(item => <Card key={item.id}><Copy strong>{item.author}</Copy><Copy>{item.text}</Copy></Card>)}
    <Card><Form key={room.pairId + revision} fields={[field('text', 'Mensagem', { required: true, multiline: true, maxLength: 800 })]}
      label="Enviar mensagem" onSubmit={async value => { await submit({ ...value, type: 'message', id: randomUUID() }); setRevision(n => n + 1); }} /></Card>
  </>;
}

function Coach({ api }) {
  const [selection, setSelection] = useState(null);
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  return <>
    <Card><Title small>Educador financeiro</Title><Form fields={[monthField,
      field('scope', 'Dados analisados', { options: [option('personal', 'Minha carteira'), option('house', 'Despesas da casa')] })]}
      initial={{ month: isoDate().slice(0, 7), scope: 'personal' }} label="Abrir resumo" onSubmit={async value => {
        setSummary(await api('finance/coach', { type: 'summary', ...value }));
        setSelection(value);
        setHistory([]);
      }} /></Card>
    {summary && <Card><Copy strong>Resumo de {summary.current.month}</Copy>
      {selection.scope === 'personal' && <Copy>Receitas {money(summary.current.income)}</Copy>}
      <Copy>Despesas {money(summary.current.expenses)}</Copy>
      {summary.previous && <Copy>Despesas no mês anterior {money(summary.previous.expenses)}</Copy>}
      {summary.current.categories?.filter(item => item.spent > 0 || item.limit > 0).map(item =>
        <Copy key={item.category}>{item.category} · {money(item.spent)}{item.limit ? ' / ' + money(item.limit) : ''}</Copy>)}
      {!summary.available && <Copy>Respostas por IA indisponíveis no servidor.</Copy>}
    </Card>}
    {history.map((item, index) => <Card key={index}><Copy strong>{item.role === 'user' ? 'Você' : 'Educador financeiro'}</Copy><Copy>{item.text}</Copy></Card>)}
    {summary?.available && <Card><Form key={history.length} fields={[
      field('agreed', 'Autorizo o envio dos totais e da conversa para a IA', { options: [option('no', 'Não'), option('yes', 'Sim')] }),
      field('question', 'Pergunta', { multiline: true, maxLength: 800, required: true }),
    ]} label="Enviar pergunta" initial={{ agreed: history.length ? 'yes' : 'no' }} onSubmit={async values => {
      if (values.agreed !== 'yes') throw new Error('Autorize o envio antes de perguntar.');
      const { reply, snapshot } = await api('finance/coach', { type: 'ask', ...selection, question: values.question,
        agreed: true, history: history.slice(-6) });
      setHistory([...history, { role: 'user', text: values.question }, { role: 'assistant', text: reply }]);
      setSummary(snapshot);
    }} /></Card>}
  </>;
}

export function Chats(props) {
  const [mode, setMode] = useState('relationship');
  return <><Choices value={mode} onChange={setMode}
    options={[option('relationship', 'Casamenteiro'), option('coach', 'Educador financeiro')]} />
    {mode === 'relationship' ? <Relationship {...props} /> : <Coach api={props.api} />}</>;
}
