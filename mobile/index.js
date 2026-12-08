import { registerRootComponent } from 'expo';
import * as SecureStore from 'expo-secure-store';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Image, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { request } from './src/api';
import { Button, Card, Choices, Copy, Form, Row, Title, field, option, palette } from './src/ui';
import { Wallet, Household } from './src/wallet';
import { Care, Chores, Dates, Goals, Market } from './src/records';
import { Chats, Cooking, Fit, Games, Shared } from './src/together';
import { cancelAccountReminders, remindersAllowed, syncReminders } from './src/reminders';

const sessionKey = 'stellardo.session';
const logo = require('../assets/marca-coracao.png');
const wordmark = require('../assets/marca-nome.png');
const screens = {
  wallet: ['Carteira', Wallet], household: ['Despesas do casal', Household], shared: ['Compartilhados', Shared],
  goals: ['Metas', Goals], care: ['Cuidado', Care], dates: ['Datas especiais', Dates], market: ['Lista de mercado', Market],
  chores: ['Afazeres da casa', Chores], games: ['Jogos a dois', Games], chat: ['Chats', Chats], cooking: ['Cozinhar a dois', Cooking],
  fit: ['Casal Fit', Fit],
};

function Login({ authenticate }) {
  const [signup, setSignup] = useState(false);
  const fields = [
    ...(signup ? [field('name', 'Seu nome', { required: true, maxLength: 60, autoCapitalize: 'words' })] : []),
    field('email', 'E-mail', { required: true, keyboardType: 'email-address', autoCapitalize: 'none', autoComplete: 'email', maxLength: 150 }),
    ...(signup ? [field('invite', 'Código de primeiro acesso ou convite', { required: true, autoCapitalize: 'characters', maxLength: 28 })] : []),
    field('password', 'Senha', { required: true, secureTextEntry: true, autoComplete: signup ? 'new-password' : 'current-password', maxLength: 120 }),
  ];
  return <>
    <View style={styles.brand}><Image source={logo} style={styles.logo} resizeMode="contain" accessibilityLabel="Logo Stellardo" />
      <Image source={wordmark} style={styles.wordmark} resizeMode="contain" /></View>
    <Title>Sua vida financeira começa aqui.</Title>
    <Copy>Acesse sua conta individual do Stellardo.</Copy>
    <Card><Choices value={signup ? 'signup' : 'login'} options={[option('login', 'Entrar'), option('signup', 'Criar conta')]}
      onChange={mode => setSignup(mode === 'signup')} />
      <Form key={String(signup)} fields={fields} label={signup ? 'Criar minha conta' : 'Entrar'}
        onSubmit={values => authenticate(signup ? 'signup' : 'login', values)} />
    </Card>
  </>;
}

function Dashboard({ user, open }) {
  return <>
    <View style={styles.brand}><Image source={logo} style={styles.logo} resizeMode="contain" /></View>
    <Title>Olá, {user.name.split(' ')[0]}!</Title>
    <Card><Title small>Finanças</Title><Row>
      {['wallet', 'household', 'goals'].map(key => <Button key={key} label={screens[key][0]} secondary onPress={() => open(key)} />)}
    </Row></Card>
    <Card><Title small>Vida a dois</Title><Row>
      {['shared', 'dates', 'chores', 'market', 'care', 'games', 'chat', 'cooking', 'fit'].map(key =>
        <Button key={key} label={screens[key][0]} secondary onPress={() => open(key)} />)}
    </Row></Card>
  </>;
}

function App() {
  const [session, setSession] = useState(null);
  const [page, setPage] = useState('home');
  const [history, setHistory] = useState([]);
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState('');
  const activeSession = useRef(null);
  const recover = useCallback(async () => {
    setBootError('');
    setReady(false);
    try {
      const token = await SecureStore.getItemAsync(sessionKey);
      if (token) {
        const { user } = await request('session', { token });
        if (user) {
          activeSession.current = { token, user };
          setSession(activeSession.current);
        }
        else await SecureStore.deleteItemAsync(sessionKey);
      }
    } catch (error) { setBootError(error.message); }
    finally { setReady(true); }
  }, []);
  useEffect(() => { recover(); }, [recover]);
  const api = useCallback(async (path, body, token) => {
    try {
      return await request(path, session, body, token);
    } catch (error) {
      if (session && error.status === 401 && !path.startsWith('games/') && activeSession.current === session) {
        activeSession.current = null;
        const cleanup = Promise.allSettled([SecureStore.deleteItemAsync(sessionKey), cancelAccountReminders(session.user.id)]);
        setSession(null);
        setPage('home');
        setHistory([]);
        await cleanup;
      }
      throw error;
    }
  }, [session]);
  useEffect(() => {
    if (!session) return;
    let active = true;
    let loading = false;
    async function reconcile() {
      if (loading || AppState.currentState !== 'active') return;
      loading = true;
      try {
        if (!await remindersAllowed() || !active) return;
        const { records } = await api('records');
        if (active) await syncReminders(session.user.id, records.dates.value);
      } catch { /* The Dates screen reports reminder errors. */ }
      finally { loading = false; }
    }
    reconcile();
    const timer = setInterval(reconcile, 60000);
    const subscription = AppState.addEventListener('change', reconcile);
    return () => { active = false; clearInterval(timer); subscription.remove(); };
  }, [api, session]);
  const open = useCallback(next => {
    if (next !== page) { setHistory(list => [...list, page]); setPage(next); }
  }, [page]);
  const back = useCallback(() => {
    if (!history.length) return false;
    setPage(history.at(-1));
    setHistory(history.slice(0, -1));
    return true;
  }, [history]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', back);
    return () => subscription.remove();
  }, [back]);
  async function authenticate(mode, values) {
    const { token, user } = await request(mode, null, values);
    await SecureStore.setItemAsync(sessionKey, token);
    activeSession.current = { token, user };
    setSession(activeSession.current);
    setPage('home');
    setHistory([]);
  }
  async function logout() {
    if (activeSession.current !== session) return;
    activeSession.current = null;
    const cleanup = Promise.allSettled([SecureStore.deleteItemAsync(sessionKey), request('logout', session, {}),
      cancelAccountReminders(session.user.id)]);
    setSession(null);
    setPage('home');
    setHistory([]);
    await cleanup;
  }
  const Screen = screens[page]?.[1];
  return <SafeAreaProvider><SafeAreaView style={styles.root}>
    <StatusBar barStyle="dark-content" />
    {session && <View style={styles.toolbar}><Row>
      {page !== 'home' && <Button label="‹ Voltar" secondary onPress={back} />}
      <Title small>Stellardo</Title>
    </Row><Button label="Sair" secondary onPress={logout} /></View>}
    <ScrollView key={page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {!ready ? <ActivityIndicator color={palette.accent} /> : bootError ? <Card>
        <Copy error>{bootError}</Copy><Button label="Tentar novamente" onPress={recover} />
      </Card> : !session ? <Login authenticate={authenticate} /> : Screen ? <>
        <Title>{screens[page][0]}</Title><Screen api={api} user={session.user} open={open} />
      </> : <Dashboard user={session.user} open={open} />}
    </ScrollView>
  </SafeAreaView></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.paper },
  toolbar: { paddingHorizontal: 16, minHeight: 52, justifyContent: 'space-between', flexDirection: 'row', alignItems: 'center' },
  content: { flexGrow: 1, padding: 16, gap: 14 },
  brand: { alignItems: 'center', padding: 20, backgroundColor: palette.tint, borderRadius: 24 },
  logo: { width: 126, height: 102 },
  wordmark: { width: 140, height: 34 },
});

registerRootComponent(App);
