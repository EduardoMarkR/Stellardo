import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, CalendarDays, Check, CheckCircle2, ChefHat, ClipboardList, Coffee, Download, Gamepad2,
  Heart, House, KeyRound, Link2, MessageCircle, Moon, QrCode, Salad, Search, ShoppingBasket, Star, Sun,
  Trophy, Users, Utensils, Wallet, Zap } from 'lucide-react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import * as SecureStore from 'expo-secure-store';
import { Directory } from 'expo-file-system';
import { randomUUID } from 'expo-crypto';
import Svg, { Path, Rect } from 'react-native-svg';
import qrcode from 'qrcode-generator';
import { matchRecipes } from '../../../recipes.mjs';
import { ingredientInfo, meals, planFitWeek } from '../../../fit-menu.mjs';
import { CoupleHero, EmptyCouple, EntryRow, Progress, SectionHeading, relationshipTitle, tones } from '../couple-ui';
import { MonthPager } from '../finance-panels';
import { fitWeekLabel, generateFitPdf, startOfFitWeek } from '../fit-pdf.mjs';
import { fitMarketName, syncFitShopping } from '../fit-shopping.mjs';
import { Label, colors } from '../ui';
import { useRecords } from './records';
import { Button, Card, Choices, Copy, Field, Form, Row, Status, field, isoDate, money, option, useResource } from './ui';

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
  const [movement, setMovement] = useState('all');
  const scanning = useRef(false);
  if (!resource.data) return <Status resource={resource} />;
  const pair = resource.data;
  const visibleEntries = pair.shared.filter(item => movement === 'all' || item.type === movement);
  const income = pair.shared.filter(item => item.type === 'income').reduce((sum, item) => sum + item.amount, 0);
  const expenses = pair.shared.filter(item => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0);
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
    <CoupleHero title="Nosso espaço" subtitle={pair.partner ?
      'Acompanhem aqui os lançamentos que vocês compartilham.' : 'Vinculem as contas com um convite por código ou QR.'} icon={Link2} tone={tones.blue} />
    <Status resource={resource} />{!!message && <Copy>{message}</Copy>}
    {pair.partner ? <>
      <Card><SectionHeading icon={CheckCircle2} tone={tones.mint} title="Contas vinculadas"
        description={pair.names?.join(' e ') ?? pair.partner.name} />
        <Row><Button label="Contas da casa" onPress={() => open('household')} />
          <Button label="Desvincular contas" secondary onPress={() => Alert.alert('Desvincular as contas?', 'Os registros compartilhados ficarão arquivados.',
            [{ text: 'Cancelar', style: 'cancel' }, { text: 'Desvincular', style: 'destructive',
              onPress: () => resource.write({ type: 'unlink' }).catch(error => setMessage(error.message)) }])} /></Row>
      </Card>
      <SectionHeading icon={Wallet} tone={tones.blue} title="Lançamentos compartilhados" />
      {pair.shared.length ? <>
        <View style={togetherStyles.metrics}>
          <NumberTile title="Receitas" amount={income} icon={ArrowDownLeft} tone={tones.mint} />
          <NumberTile title="Despesas" amount={expenses} icon={ArrowUpRight} tone={tones.pink} />
        </View>
        <Choices value={movement} onChange={setMovement} options={[option('all', 'Todos'), option('income', 'Receitas'), option('expense', 'Despesas')]} />
        {visibleEntries.length ? visibleEntries.map(item => <Card key={item.id}>
          <View style={togetherStyles.metricLine}>
            <View style={togetherStyles.flex}><Label style={togetherStyles.ingredient}>{item.name}</Label>
              <Label style={togetherStyles.quantitySmall}>{item.owner} · {item.date.split('-').reverse().join('/')}</Label></View>
            <Label style={togetherStyles.entryAmount}>{money(item.amount)}</Label>
          </View>
        </Card>) : <EmptyCouple icon={Wallet} tone={tones.blue} title="Nenhum lançamento neste filtro" />}
      </> : <><EmptyCouple icon={Wallet} tone={tones.blue} title="Nenhum lançamento compartilhado"
        description="Para compartilhar uma receita ou despesa, abra a Carteira e escolha o lançamento." />
        <Button label="Abrir Carteira" secondary onPress={() => open('wallet')} /></>}
    </> : <>
      <Card><SectionHeading icon={QrCode} tone={tones.blue} title="Convidar a outra pessoa"
        description="O código vale por 24 horas. A outra pessoa entra pela própria conta." />
        <Button label={code ? 'Gerar outro convite' : 'Gerar código e QR'} onPress={async () => {
          try { setCode((await resource.write({ type: 'invite' })).code); } catch (error) { setMessage(error.message); }
        }} />
        {!!code && <><View style={togetherStyles.qrPanel}><QR text={'stellardo:' + code} />
          <Label selectable style={togetherStyles.inviteCode}>{code}</Label></View><Row>
          <Button label="Copiar código" secondary onPress={async () => {
            try { await Clipboard.setStringAsync(code); setMessage('Código copiado.'); }
            catch (error) { setMessage(error.message); }
          }} />
          <Button label="Compartilhar código" secondary onPress={() => Share.share({ message: 'Convite Stellardo: ' + code })} />
        </Row></>}
      </Card>
      <Card><SectionHeading icon={KeyRound} tone={tones.blue} title="Aceitar convite" />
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
  const [activeRecipe, setActiveRecipe] = useState(null);
  return <>
    <CoupleHero title="Receita em dupla" subtitle="Escolham o que têm em casa e dividam o preparo." icon={ChefHat} tone={tones.gold} />
    <Card><SectionHeading icon={ShoppingBasket} tone={tones.gold} title="O que tem na despensa?" />
      <Form fields={[field('ingredients', 'Ingredientes disponíveis', { required: true, multiline: true, placeholder: 'Separe os ingredientes por vírgula ou linha' }),
      field('staples', 'Tenho azeite e sal', { options: [option('yes', 'Sim'), option('no', 'Não')] })]} initial={{ staples: 'no' }}
      label="Encontrar receitas" onSubmit={value => {
        setResult(matchRecipes(value.ingredients, value.staples === 'yes'));
        setActiveRecipe(null);
      }} /></Card>
    {result && !result.choices.length && <EmptyCouple icon={Search} title="Nenhuma receita encontrada"
      description="Experimente acrescentar outros ingredientes que vocês têm em casa." tone={tones.gold} />}
    {!!result?.unrecognized.length && <Copy>Ingredientes não identificados · {result.unrecognized.join(', ')}</Copy>}
    {!!result?.choices.length && <SectionHeading title="Escolham a receita"
      description={result.choices.length + (result.choices.length === 1 ? ' opção encontrada' : ' opções encontradas')} />}
    {result?.choices.map(recipe => <View key={recipe.title} style={togetherStyles.stack}>
      <EntryRow icon={Utensils} tone={tones.gold} title={recipe.title}
        description={recipe.minutes + ' min · ' + (recipe.missing === 0 ? 'Vocês já têm tudo' :
          recipe.missing === 1 ? 'Falta 1 ingrediente' : 'Faltam ' + recipe.missing + ' ingredientes')}
        selected={activeRecipe === recipe.title}
        onPress={() => setActiveRecipe(activeRecipe === recipe.title ? null : recipe.title)} />
      {activeRecipe === recipe.title && <RecipeSteps recipe={recipe} />}
    </View>)}
  </>;
}

function RecipeSteps({ recipe }) {
  const [checked, setChecked] = useState([]);
  const total = recipe.steps.length;
  function toggle(index) {
    setChecked(previous => previous.includes(index) ? previous.filter(value => value !== index) : [...previous, index]);
  }
  return <Card>
    <SectionHeading icon={ClipboardList} tone={tones.gold} title="Ingredientes" />
    {recipe.items.map(item => <Ingredient key={item.id} name={item.name} quantity={item.amount} missing={!item.available} />)}
    <SectionHeading icon={ChefHat} tone={tones.gold} title="Modo de preparo" />
    <Progress label={checked.length === total ? 'Receita concluída' : checked.length + ' de ' + total + ' etapas concluídas'}
      current={checked.length} total={total} tone={tones.gold} />
    {recipe.steps.map(([who, what], index) => {
      const done = checked.includes(index);
      return <Pressable key={index} accessibilityRole="checkbox" accessibilityState={{ checked: done }}
        accessibilityLabel={who + '. ' + what} onPress={() => toggle(index)}
        style={[togetherStyles.step, done && { backgroundColor: tones.mint.tint }]}>
        <View style={togetherStyles.stepNumber}>{done ? <Check size={16} color={tones.mint.accent} /> :
          <Label style={togetherStyles.numberText}>{index + 1}</Label>}</View>
        <View style={togetherStyles.flex}><Label style={togetherStyles.ingredient}>{who}</Label><Copy>{what}</Copy></View>
      </Pressable>;
    })}
  </Card>;
}

function Ingredient({ name, quantity, missing }) {
  return <View style={togetherStyles.ingredientLine}>
    <Label style={[togetherStyles.ingredient, togetherStyles.flex]}>{name}{missing ? ' · falta' : ''}</Label>
    <Label style={togetherStyles.quantity}>{quantity}</Label>
  </View>;
}

const mealIcons = [Coffee, Sun, Moon];

export function Fit({ api, open }) {
  const resource = useRecords(api);
  const [selection, setSelection] = useState(null);
  const [plan, setPlan] = useState(null);
  const [detail, setDetail] = useState(null);
  const [dayIndex, setDayIndex] = useState(0);
  const [pdfMessage, setPdfMessage] = useState('');
  const [marketStatus, setMarketStatus] = useState(null);
  const [variation, setVariation] = useState(0);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const syncLock = useRef(false);
  const [weekStart, setWeekStart] = useState(startOfFitWeek);
  const personal = resource.data?.records.care.value.allergies;
  const partner = resource.data?.partnerCare?.allergies;
  const lists = resource.data?.records.market.value ?? [];
  const marketList = lists.find(list => list.name === fitMarketName);
  async function make(values, change) {
    if (syncLock.current) return;
    const nextPlan = planFitWeek({ ...values, variation: change });
    const start = change ? weekStart : startOfFitWeek();
    setPlan(nextPlan);
    setSelection(values);
    setVariation(change);
    setDetail(null);
    setDayIndex(0);
    setMarketStatus(null);
    setPdfMessage('');
    setWeekStart(start);
    await addList(nextPlan, start);
  }
  async function addList(menu, start) {
    if (syncLock.current || !menu?.shopping.length) return;
    syncLock.current = true;
    setSaving(true);
    setMarketStatus(null);
    try {
      const listId = await syncFitShopping(api, menu.shopping, start, randomUUID);
      setMarketStatus(listId
        ? { listId, text: 'Lista salva em Lista de mercado.' }
        : { needsLink: true, text: 'Vinculem as contas para salvar a lista compartilhada.' });
    } catch (error) {
      setMarketStatus({ error: true, text: 'A lista ainda não foi salva. ' + error.message });
    } finally {
      syncLock.current = false;
      setSaving(false);
    }
  }
  async function download() {
    if (exporting) return;
    setExporting(true);
    setPdfMessage('');
    try {
      const directory = await Directory.pickDirectoryAsync();
      const pdf = await generateFitPdf(plan, weekStart);
      const file = directory.createFile('Cardapio-Casal-Fit-' + weekStart + '.pdf', 'application/pdf');
      file.write(pdf);
      setPdfMessage('PDF salvo como ' + file.name + '.');
    } catch (error) {
      if (!/cancel/i.test(error.message)) setPdfMessage('Não foi possível salvar o PDF. Escolha outra pasta e tente novamente.');
    } finally {
      setExporting(false);
    }
  }
  const day = plan?.week[dayIndex];
  const unknownItems = plan ? [...plan.unknown.avoided, ...plan.unknown.allergies] : [];
  return <>
    <CoupleHero title="Uma semana à mesa" subtitle="Café da manhã, almoço e jantar para duas pessoas." icon={Salad} tone={tones.mint} />
    <Card><SectionHeading icon={Heart} tone={tones.mint} title="Preferências do casal" />
      <Form key={String(Boolean(resource.data))} fields={[
        field('avoided', 'Alimentos que vocês não comem', { multiline: true, placeholder: 'Separe os itens por vírgula' }),
        field('allergies', 'Alergias e restrições', { multiline: true, placeholder: 'Separe os itens por vírgula' }),
      ]} initial={{ allergies: [personal, partner].filter(Boolean).join(', ') }} label="Gerar cardápio semanal" onSubmit={values => make(values, 0)} />
    </Card>
    {plan && <>
      {unknownItems.length > 0 && <Copy error>Revise estes itens antes de gerar o cardápio · {unknownItems.join(', ')}</Copy>}
      {!!plan.unavailable.length && <Copy>Sem opções para {plan.unavailable.join(', ')} com as restrições informadas.</Copy>}
      {day && <Card><SectionHeading icon={CalendarDays} tone={tones.mint} title="Cardápio da semana" description={fitWeekLabel(weekStart)} />
        {!!plan.shopping.length && <>
          <EntryRow icon={Download} tone={tones.blue} title={exporting ? 'Preparando PDF…' : 'Baixar PDF'}
            description="Cardápio e lista de compras em um arquivo." onPress={download} />
          <EntryRow icon={ShoppingBasket} tone={tones.mint}
            title={saving ? 'Salvando lista…' : marketStatus?.listId || marketList ? 'Atualizar lista no mercado' : 'Enviar para Lista de mercado'}
            description={fitMarketName} onPress={() => marketStatus?.needsLink ? open('shared') : addList(plan, weekStart)} />
          {!!marketStatus && <Copy error={marketStatus.error}>{marketStatus.text}</Copy>}
          {!!pdfMessage && <Copy>{pdfMessage}</Copy>}
          {!!marketStatus?.listId && <Button label="Abrir Lista de mercado" secondary onPress={() => open('fitMarket')} />}
        </>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={togetherStyles.days}>
          {plan.week.map(({ day: name }, index) => <Pressable key={name} accessibilityRole="button"
            accessibilityLabel={name} accessibilityState={{ selected: index === dayIndex }}
            onPress={() => { setDayIndex(index); setDetail(null); }}
            style={[togetherStyles.dayTab, index === dayIndex && togetherStyles.dayActive]}>
            <Label style={[togetherStyles.dayLabel, index === dayIndex && togetherStyles.dayLabelActive]}>{name.slice(0, 3)}</Label>
          </Pressable>)}
        </ScrollView>
        <SectionHeading title={day.day} />
        {day.recipes.map((recipe, index) => recipe && <View key={meals[index].id} style={togetherStyles.stack}>
          <EntryRow icon={mealIcons[index]} tone={tones.mint} title={recipe.title} description={meals[index].label}
            selected={detail === index} onPress={() => setDetail(detail === index ? null : index)} />
          {detail === index && <View style={togetherStyles.breakdown}>
            {recipe.items.map(({ id, amount }) => {
              const item = ingredientInfo(id);
              return <Ingredient key={id} name={item.name} quantity={amount + ' ' + item.unit} />;
            })}
            <Copy strong>Modo de preparo</Copy>
            {recipe.steps.map((step, position) => <Copy key={position}>{position + 1}. {step}</Copy>)}
          </View>}
        </View>)}
        <Button label="Gerar outra combinação" secondary disabled={saving} onPress={() => make(selection, variation + 1)} />
      </Card>}
      {!!plan.shopping.length && <Card><SectionHeading icon={ShoppingBasket} tone={tones.mint} title="Lista de compras da semana" />
        {plan.shopping.map(item => <Ingredient key={item.id} name={item.name} quantity={item.amount + ' ' + item.unit} />)}
      </Card>}
    </>}
  </>;
}

const gameList = [
  { id: 'match', title: 'Sintonia', description: 'Vejam quantas escolhas batem.', icon: Heart, tone: tones.pink },
  { id: 'talk', title: 'Perguntas a dois', description: 'Descubram histórias um do outro.', icon: MessageCircle, tone: tones.blue },
  { id: 'clues', title: 'Pistas', description: 'Uma pessoa dá a pista, a outra adivinha.', icon: Search, tone: tones.gold },
  { id: 'quick', title: 'Duelo relâmpago', description: 'Respondam em turnos contra o relógio.', icon: Zap, tone: tones.plum },
  { id: 'vote', title: 'Ideias de encontro', description: 'Votem no próximo programa de vocês.', icon: Star, tone: tones.mint },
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
    <CoupleHero title="Escolham o desafio" subtitle="Criem uma sala e joguem cada pessoa no seu celular."
      icon={Gamepad2} />
    {!!error && <Copy error>{error}</Copy>}
    <Card><SectionHeading icon={Trophy} title="Escolher um jogo" />
      {gameList.map(({ id, ...game }) => <EntryRow key={id} {...game}
        selected={mode === id} onPress={() => setMode(id)} />)}
      <Form fields={[]} label="Criar sala" onSubmit={async () => join(await api('games/rooms', { mode }))} />
      <Button label="Retomar sala" secondary onPress={resume} />
    </Card>
    <Card><SectionHeading icon={KeyRound} tone={tones.blue} title="Entrar em uma sala" /><Form fields={[field('code', 'Código da sala', { required: true, autoCapitalize: 'characters', maxLength: 12 })]}
      label="Entrar no jogo" onSubmit={async values => {
        const code = normalCode(values.code);
        if (!/^[A-Z2-9]{8}$/.test(code)) throw new Error('Informe o código de 8 caracteres da sala.');
        await join(await api('games/rooms/' + code + '/join', {}));
      }} /></Card>
  </>;
  const state = room.state;
  const game = gameList.find(item => item.id === state.mode);
  const role = state.turn === state.self;
  const isReader = state.reader === state.self;
  const needsClue = state.clues?.length === state.attempts?.length;
  return <>
    {!!error && <Copy error>{error}</Copy>}
    <CoupleHero title={game.title} subtitle={state.phase === 'waiting' ? 'Envie o código para a outra pessoa entrar.' : game.description}
      icon={game.icon} tone={game.tone} />
    <Card><SectionHeading icon={Users} tone={game.tone} title={'Sala ' + state.code}
      description={state.phase === 'waiting' ? 'Aguardando a outra pessoa' : state.phase === 'done' ? 'Partida concluída' : 'Cada pessoa no seu celular'} />
      <Row><Button label="Compartilhar código" secondary onPress={() => Share.share({ message: 'Sala Stellardo: ' + state.code })} />
        <Button label="Voltar ao menu" secondary onPress={() => { setRoom(null); setDraft(''); setError(''); }} disabled={busy} /></Row></Card>
    {state.phase !== 'waiting' && <Card>
      <SectionHeading icon={state.phase === 'done' ? Trophy : Gamepad2} tone={game.tone}
        title={state.phase === 'done' ? 'Resultado' : state.mode === 'vote' ? 'Suas escolhas' : 'Rodada ' + (state.round + 1)} />
      {!!state.prompt && <Label style={togetherStyles.prompt}>{state.prompt}</Label>}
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
        {state.phase === 'playing' && <Progress label={state.seconds + ' segundos restantes'} current={state.seconds} total={30} tone={game.tone} />}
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
    <Card><SectionHeading icon={Heart} title="Ajuda da IA" tone={tones.pink} /><Copy>{room.available ?
      'A IA só recebe trechos da conversa quando os dois permitem e alguém solicita uma resposta.' : 'A IA está indisponível neste servidor. A conversa entre vocês continua disponível.'}</Copy>
      {(room.available || room.approved) && <Row>
        <Button label={room.approved ? 'Retirar autorização' : 'Autorizar respostas da IA'} secondary onPress={consent} />
        {room.available && <Button label="Pedir resposta da IA" disabled={!room.approved || !room.partnerApproved || !last || last.ai}
          onPress={() => submit({ type: 'ask', latestId: last.id }).catch(cause => setError(cause.message))} />}
      </Row>}
    </Card>
    {!room.messages.length && <EmptyCouple icon={MessageCircle} title="Comecem a conversa"
      description="A primeira mensagem aparece aqui para vocês dois." tone={tones.pink} />}
    {room.messages.map(item => <View key={item.id}
      style={[togetherStyles.bubble, item.mine && togetherStyles.myBubble, item.ai && togetherStyles.aiBubble]}>
      <Copy strong>{item.ai ? relationshipTitle : item.mine ? 'Você' : item.author}</Copy><Copy>{item.text}</Copy>
    </View>)}
    <Card><Form key={room.pairId + revision} fields={[field('text', 'Mensagem', { required: true, multiline: true, maxLength: 800 })]}
      label="Enviar mensagem" onSubmit={async value => { await submit({ ...value, type: 'message', id: randomUUID() }); setRevision(n => n + 1); }} /></Card>
  </>;
}

function NumberTile({ title, amount, icon: Icon, tone }) {
  return <View style={[togetherStyles.metricTile, { backgroundColor: tone.tint }]}>
    <View style={togetherStyles.metricIcon}><Icon size={17} strokeWidth={2} color={tone.accent} /></View>
    <Label style={[togetherStyles.metricName, { color: tone.accent }]}>{title}</Label>
    <Label style={togetherStyles.metricValue}>{money(amount)}</Label>
  </View>;
}

const scopeOptions = [
  { value: 'personal', label: 'Minha carteira', note: 'Receitas e despesas pessoais', icon: Wallet },
  { value: 'house', label: 'Contas da casa', note: 'Despesas divididas pelo casal', icon: House },
];
const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function Coach({ api }) {
  const [month, setMonth] = useState(() => isoDate().slice(0, 7));
  const [scope, setScope] = useState('personal');
  const [selection, setSelection] = useState(null);
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const selectedScope = scopeOptions.find(item => item.value === selection?.scope)?.label;
  const categories = summary?.current.categories?.filter(item => item.spent > 0 || item.limit > 0)
    .sort((first, second) => second.spent - first.spent) ?? [];
  const largest = Math.max(0, ...categories.map(item => item.spent));
  const displayedMonth = summary && monthFormat.format(new Date(summary.current.month + '-01T00:00:00Z'));
  async function loadSummary() {
    if (loading) return;
    const value = { month, scope };
    setLoading(true);
    setError('');
    try {
      setSummary(await api('finance/coach', { type: 'summary', ...value }));
      setSelection(value);
      setHistory([]);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setLoading(false);
    }
  }
  return <>
    <Card>
      <Label accessibilityRole="header" style={togetherStyles.coachLabel}>O que você quer analisar?</Label>
      <View accessibilityRole="radiogroup" style={togetherStyles.scopeOptions}>
        {scopeOptions.map(({ value, label, note, icon: Icon }) => {
          const active = scope === value;
          return <Pressable key={value} accessibilityRole="radio" accessibilityLabel={label}
            accessibilityHint={note} accessibilityState={{ checked: active, disabled: loading }}
            disabled={loading} onPress={() => setScope(value)}
            style={({ pressed }) => [togetherStyles.scopeTile, active && togetherStyles.scopeActive, pressed && togetherStyles.pressed]}>
            <View style={togetherStyles.scopeTop}>
              <Icon size={20} strokeWidth={1.85} color={tones.blue.accent} />
              <View style={[togetherStyles.scopeRadio, active && togetherStyles.scopeRadioActive]}>
                {active && <Check size={10} strokeWidth={3} color="#FFFFFF" />}
              </View>
            </View>
            <Label style={togetherStyles.scopeName}>{label}</Label>
            <Label style={togetherStyles.scopeNote}>{note}</Label>
          </Pressable>;
        })}
      </View>
      <Label style={togetherStyles.coachPeriodLabel}>Mês de referência</Label>
      <MonthPager compact month={month} onChange={setMonth} />
      {!!error && <Copy error>{error}</Copy>}
      <Pressable accessibilityRole="button" accessibilityLabel="Ver resumo financeiro"
        accessibilityState={{ busy: loading, disabled: loading }} disabled={loading} onPress={loadSummary}
        style={({ pressed }) => [togetherStyles.coachAction, (pressed || loading) && togetherStyles.pressed]}>
        <Label style={togetherStyles.coachActionLabel}>{loading ? 'Carregando…' : 'Ver resumo financeiro'}</Label>
        <ArrowRight size={18} color="#FFFFFF" />
      </Pressable>
    </Card>
    {summary && <>
      <SectionHeading title="Resumo do mês" description={selectedScope + ' · ' + displayedMonth} icon={Wallet} tone={tones.blue} />
      <View style={togetherStyles.metrics}>
        {selection.scope === 'personal' && <NumberTile title="Receitas" amount={summary.current.income} icon={ArrowDownLeft} tone={tones.mint} />}
        <NumberTile title="Despesas" amount={summary.current.expenses} icon={ArrowUpRight} tone={tones.pink} />
      </View>
      {summary.previous && <Card><SectionHeading title="Mês anterior" description={'Despesas de ' + money(summary.previous.expenses)}
        icon={CalendarDays} tone={tones.blue} /></Card>}
      {!!categories.length && <Card><SectionHeading title="Gastos por categoria" icon={ClipboardList} tone={tones.blue} />
        {categories.map(item => <Progress key={item.category}
          label={item.category + ' · ' + money(item.spent) + (item.limit ? ' de ' + money(item.limit) : '')}
          current={item.spent} total={item.limit || largest} tone={item.limit && item.spent > item.limit ? tones.pink : tones.blue} />)}
      </Card>}
      {!summary.available && <EmptyCouple icon={MessageCircle} tone={tones.blue} title="Chat de IA indisponível"
        description="Você ainda pode consultar o resumo e as categorias deste período." />}
    </>}
    {history.map((item, index) => <View key={index} style={[togetherStyles.bubble,
      item.role === 'user' ? togetherStyles.myBubble : togetherStyles.aiBubble]}>
      <Copy strong>{item.role === 'user' ? 'Você' : 'Educador financeiro'}</Copy><Copy>{item.text}</Copy>
    </View>)}
    {summary?.available && <Card><SectionHeading icon={MessageCircle} title="Pergunte sobre o mês" tone={tones.blue} />
      <Form key={history.length} fields={[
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

export function Chats({ initialMode = 'relationship', ...props }) {
  const [mode, setMode] = useState(initialMode);
  const talking = mode === 'relationship';
  return <><CoupleHero title={talking ? 'Conversas que aproximam' : 'Seus gastos em foco'}
    subtitle={talking ? 'Um espaço para vocês conversarem e pedirem ajuda juntos.' : 'Acompanhe o mês, compare períodos e tire dúvidas sobre seu orçamento.'}
    icon={talking ? MessageCircle : Wallet} tone={talking ? tones.pink : tones.blue} />
    <Choices value={mode} onChange={setMode}
    options={[option('relationship', relationshipTitle), option('coach', 'Educador financeiro')]} />
    {mode === 'relationship' ? <Relationship {...props} /> : <Coach api={props.api} />}</>;
}

const togetherStyles = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: 7 },
  ingredientLine: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 30,
    borderBottomWidth: 1, borderBottomColor: colors.border },
  ingredient: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  quantity: { color: colors.muted, fontSize: 12, maxWidth: '43%', textAlign: 'right' },
  quantitySmall: { color: colors.muted, fontSize: 12, marginTop: 3 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metricTile: { flex: 1, minWidth: 130, padding: 12, borderRadius: 17, gap: 4 },
  metricIcon: { alignSelf: 'flex-start', backgroundColor: colors.panel, borderRadius: 9, padding: 7, marginBottom: 3 },
  metricName: { fontSize: 13, fontWeight: '800' },
  metricValue: { fontSize: 19, letterSpacing: -0.4, fontWeight: '800' },
  metricLine: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  entryAmount: { fontSize: 15, fontWeight: '800', flexShrink: 1, textAlign: 'right' },
  qrPanel: { backgroundColor: tones.blue.tint, borderRadius: 17, alignItems: 'center', padding: 12, gap: 8 },
  inviteCode: { fontSize: 21, letterSpacing: 2, fontWeight: '800', color: tones.blue.dark },
  coachLabel: { fontSize: 18, fontWeight: '800', letterSpacing: -0.35 },
  scopeOptions: { flexDirection: 'row', gap: 8 },
  scopeTile: { flex: 1, minWidth: 0, padding: 10, borderWidth: 1, borderColor: colors.border,
    borderRadius: 13, backgroundColor: colors.panel, gap: 4 },
  scopeActive: { borderColor: tones.blue.accent, backgroundColor: '#EAF2FB' },
  scopeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 },
  scopeRadio: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: '#778BA3',
    alignItems: 'center', justifyContent: 'center' },
  scopeRadioActive: { backgroundColor: tones.blue.accent, borderColor: tones.blue.accent },
  scopeName: { color: tones.blue.dark, fontSize: 13, fontWeight: '800' },
  scopeNote: { color: colors.muted, fontSize: 11, lineHeight: 15 },
  coachPeriodLabel: { fontSize: 12, fontWeight: '700', color: colors.muted, marginTop: 3 },
  coachAction: { backgroundColor: tones.blue.dark, borderRadius: 12, minHeight: 45,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  coachActionLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  pressed: { opacity: 0.66 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 9,
    borderRadius: 13, backgroundColor: tones.gold.tint },
  stepNumber: { width: 26, height: 26, borderRadius: 8, backgroundColor: colors.panel,
    alignItems: 'center', justifyContent: 'center' },
  numberText: { color: tones.gold.accent, fontWeight: '800' },
  days: { gap: 5, paddingVertical: 3 },
  dayTab: { minWidth: 42, minHeight: 44, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center',
    borderRadius: 11, backgroundColor: tones.mint.tint },
  dayActive: { backgroundColor: tones.mint.dark },
  dayLabel: { color: tones.mint.dark, fontWeight: '700', textTransform: 'capitalize' },
  dayLabelActive: { color: '#FFFFFF' },
  breakdown: { gap: 5, padding: 9, backgroundColor: tones.mint.tint, borderRadius: 12 },
  prompt: { fontSize: 19, lineHeight: 25, fontWeight: '800' },
  bubble: { maxWidth: '90%', alignSelf: 'flex-start', padding: 11, borderWidth: 1, borderColor: colors.border,
    borderRadius: 14, borderBottomLeftRadius: 4, backgroundColor: colors.panel },
  myBubble: { alignSelf: 'flex-end', borderBottomLeftRadius: 14, borderBottomRightRadius: 4, backgroundColor: tones.pink.tint },
  aiBubble: { maxWidth: '100%', backgroundColor: tones.plum.tint },
});
