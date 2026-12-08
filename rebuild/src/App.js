import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeftRight, Bell, ChevronLeft, CircleUserRound, Heart, House, Target, Wallet } from 'lucide-react-native';
import { useAccount } from './account';
import { AuthGate } from './auth';
import { CoupleHub } from './couple-hub';
import { relationshipTitle } from './couple-ui';
import { Care, Chores, Dates, Market } from './features/records';
import { CoupleAlerts, useCoupleAlerts } from './features/couple-alerts';
import { useResource } from './features/ui';
import { Goals } from './features/goals';
import { remindersAllowed, syncReminders } from './features/reminders';
import { Chats, Cooking, Fit, Games, Shared } from './features/together';
import { Household, Wallet as WalletScreen } from './features/wallet';
import { Tabs } from './finance-panels';
import { fitMarketName } from './fit-shopping.mjs';
import { createPreviewApi, interactivePreview, previewUsers } from './preview-data';
import { Home } from './screens';
import { preview } from './supabase';
import { Brand, Button, Card, Field, Label, colors } from './ui';

const navigation = [
  ['home', 'Início', House], ['wallet', 'Carteira', Wallet], ['household', 'Casal', Heart],
  ['goals', 'Metas', Target], ['shared', 'Compartilhados', ArrowLeftRight],
];
const features = [
  ['dates', 'Datas especiais', Dates], ['chores', 'Afazeres da casa', Chores],
  ['market', 'Lista de mercado', Market], ['fitMarket', 'Lista de mercado', props => <Market {...props} initialListName={fitMarketName} />],
  ['care', 'Cuidado', Care],
  ['coupleGoals', 'Metas do casal', props => <Goals {...props} initialScope="coupleGoals" />],
  ['games', 'Jogos a dois', Games], ['chat', relationshipTitle, Chats],
  ['coach', 'Educador financeiro', props => <Chats {...props} initialMode="coach" />],
  ['cooking', 'Cozinhar a dois', Cooking], ['fit', 'Casal Fit', Fit],
];
const screens = { wallet: WalletScreen, household: Household, goals: Goals, shared: Shared,
  ...Object.fromEntries(features.map(([key, , Component]) => [key, Component])) };
const titles = Object.fromEntries([...navigation, ...features, ['account', 'Minha conta'], ['notifications', 'Notificações']]
  .map(([key, label]) => [key, label]));
const tabFor = key => features.some(([item]) => item === key) ? 'household' : key;

function Navigation({ page, onOpen }) {
  return <View style={styles.navigation}>
    {navigation.map(([key, label, Icon]) => {
      const active = tabFor(page) === key;
      return <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: active }}
        onPress={() => onOpen(key)} style={[styles.navItem, active && styles.navActive]}>
        <Icon size={17} strokeWidth={active ? 2.2 : 1.65} color={active ? colors.brand : colors.muted} />
        <Label numberOfLines={1} style={[styles.navLabel, active && styles.navLabelActive]}>{label}</Label>
      </Pressable>;
    })}
  </View>;
}

const sections = [{ value: 'house', label: 'Contas da casa' }, { value: 'life', label: 'Vida a dois' }];

function AccountLink({ account }) {
  const [password, setPassword] = useState('');
  const legacy = account.problem?.code === 'previous_password_required';
  return <Card style={styles.profileCard}>
    <Label accessibilityRole="header" style={styles.section}>{legacy ? 'Recuperar seus registros' : 'Preparar sua conta'}</Label>
    {!!account.problem && <Label accessibilityLiveRegion="polite">{account.problem.message}</Label>}
    {legacy && <Field title="Senha anterior do Stellardo" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />}
    <Button onPress={() => account.retry(legacy ? password : undefined)} disabled={account.checkingProfile || (legacy && password.length < 8)}>
      {account.checkingProfile ? 'Aguarde…' : legacy ? 'Recuperar meus registros' : 'Tentar novamente'}
    </Button>
    <Button onPress={account.signOut} secondary>Sair</Button>
  </Card>;
}

function Workspace() {
  const account = useAccount();
  const activeSimulation = preview && interactivePreview;
  const [page, setPage] = useState(() => activeSimulation
    ? process.env.EXPO_PUBLIC_STELLARDO_PREVIEW_PAGE === 'goals' ? 'goals' : 'household' : 'home');
  const [section, setSection] = useState(() => activeSimulation ? 'life' : 'house');
  const [simUser, setSimUser] = useState('eduardo');
  const [simProfile, setSimProfile] = useState(null);
  const [simError, setSimError] = useState('');
  const simApi = useMemo(() => createPreviewApi(simUser), [simUser]);
  const [history, setHistory] = useState([]);
  const profile = activeSimulation ? (simProfile?.key === simUser ? simProfile.user : null) :
    preview ? { name: 'Alex', id: 'preview' } : account.profile;
  const api = preview ? simApi : account.api;
  const notificationProfile = account.recovering ? null : profile;
  const activity = useResource(api, notificationProfile ? 'notifications' : null, notificationProfile ? 10000 : 0);
  const notifications = useCoupleAlerts(activity, notificationProfile);
  const unread = notifications?.events.filter(event => !event.read).length ?? 0;
  const signIn = page === 'auth' || (!preview && (!account.session || account.recovering));
  const busy = activeSimulation ? !profile && !simError :
    !preview && (!account.initialized || (account.session && !account.recovering &&
      account.checkingProfile && !account.problem && !account.profile));
  const active = screen => profile && screen !== 'auth' && !account.recovering;
  function show(next) {
    if (next === page) return;
    if (next === 'household') setSection('house');
    setHistory(values => [...values, page]);
    setPage(next);
  }
  function tab(next) {
    setPage(next);
    setHistory([]);
  }
  function back() {
    if (!history.length && page === 'home') return false;
    setPage(history.at(-1) || 'home');
    setHistory(values => values.slice(0, -1));
    return true;
  }
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', back);
    return () => subscription.remove();
  }, [history, page]);
  useEffect(() => {
    if (!preview && account.profile) {
      setPage('home');
      setHistory([]);
    }
  }, [account.profile]);
  useEffect(() => {
    if (!activeSimulation) return undefined;
    let mounted = true;
    setSimError('');
    simApi('profile').then(({ user }) => {
      if (mounted) setSimProfile({ key: simUser, user });
    }).catch(error => { if (mounted) setSimError(error.message); });
    return () => { mounted = false; };
  }, [activeSimulation, simApi, simUser]);
  useEffect(() => {
    if (preview || !profile) return undefined;
    let active = true;
    let checking = false;
    async function refreshReminders() {
      if (checking || AppState.currentState !== 'active') return;
      checking = true;
      try {
        if (!await remindersAllowed() || !active) return;
        const { records } = await api('records');
        if (active) await syncReminders(profile.id, records.dates.value);
      } catch { /* Date settings show permissions and scheduling errors. */ }
      finally { checking = false; }
    }
    void refreshReminders();
    const timer = setInterval(refreshReminders, 60000);
    const subscription = AppState.addEventListener('change', refreshReminders);
    return () => { active = false; clearInterval(timer); subscription.remove(); };
  }, [api, profile]);
  const Screen = screens[page];
  return <SafeAreaView style={styles.safe}>
    <StatusBar style="dark" />
    <View style={styles.header}>
      <Brand />
      {active(page) && <View style={styles.headerActions}>
        <Pressable accessibilityRole="button" accessibilityLabel="Abrir notificações"
          accessibilityHint={unread ? unread + ' avisos não lidos' : undefined}
          onPress={() => { void activity.refresh(); show('notifications'); }} style={styles.profile}>
          <Bell size={18} color={colors.brand} strokeWidth={1.7} />
          {!!unread && <View style={styles.notificationBadge}><Label style={styles.notificationCount}>{unread > 9 ? '9+' : unread}</Label></View>}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Abrir minha conta"
          onPress={() => show(preview ? 'auth' : 'account')} style={styles.profile}>
          <CircleUserRound size={19} color={colors.brand} strokeWidth={1.7} />
        </Pressable>
      </View>}
    </View>
    {activeSimulation && <View style={styles.simulatorBar}>
      <View style={styles.simTitle}><Label style={styles.simTitleText}>Simulação</Label><Label style={styles.simCaption}>Troque de perfil</Label></View>
      <Tabs options={previewUsers.map(({ key, name }) => ({ value: key, label: name }))} value={simUser} onChange={setSimUser} />
    </View>}
    <ScrollView key={page + (profile?.id || '') + (page === 'household' ? section : '')} style={styles.scroll} contentContainerStyle={styles.main}
      keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {busy ? <ActivityIndicator color={colors.brand} /> : signIn ?
        <AuthGate key={account.recovering ? 'recovery' : 'auth'} onBack={preview ? back : undefined}
          onAuthenticate={account.authenticate} onReset={account.requestPasswordReset}
          recovering={account.recovering} onSavePassword={account.setNewPassword} onCancelRecovery={account.signOut}
          initialMode={preview ? 'signup' : 'login'} externalMessage={account.problem?.message} /> :
        activeSimulation && simError ? <Card style={styles.profileCard}><Label>{simError}</Label></Card> :
        !profile ? <AccountLink account={account} /> : page === 'home' ? <Home api={api} onOpen={show} /> : <>
          <View style={styles.heading}>
            {(tabFor(page) !== page || page === 'account' || page === 'notifications') &&
              <Pressable accessibilityRole="button" accessibilityLabel="Voltar" style={styles.back} onPress={back}>
                <ChevronLeft size={19} color={colors.brand} />
              </Pressable>}
            <Label accessibilityRole="header" style={styles.section}>{titles[page]}</Label>
          </View>
          {page === 'household' && <Tabs options={sections} value={section} onChange={setSection} />}
          {page === 'household' && section === 'life' ? <CoupleHub onOpen={show} /> :
            Screen && <Screen api={api} user={profile} open={show} />}
          {page === 'notifications' && <CoupleAlerts data={notifications} resource={activity} open={show} api={api} user={profile} />}
          {page === 'account' && <Card style={styles.profileCard}>
            <Label style={styles.section}>{profile.name}</Label><Label>{profile.email}</Label>
            <Button secondary onPress={account.signOut}>Sair</Button>
          </Card>}
        </>}
    </ScrollView>
    {!busy && active(page) && <Navigation page={page} onOpen={tab} />}
  </SafeAreaView>;
}

export default function App() {
  return <SafeAreaProvider><Workspace /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, minHeight: 52 },
  profile: { width: 37, height: 37, borderRadius: 11, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.panel, alignItems: 'center', justifyContent: 'center' },
  headerActions: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  notificationBadge: { position: 'absolute', top: -4, right: -4, minWidth: 15, height: 15, paddingHorizontal: 2,
    borderRadius: 8, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  notificationCount: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  scroll: { flex: 1 },
  main: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 19, gap: 11 },
  navigation: { backgroundColor: colors.panel, borderTopWidth: 1, borderColor: colors.border, flexDirection: 'row', padding: 4, gap: 2 },
  navItem: { flex: 1, minHeight: 47, alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 12 },
  navActive: { backgroundColor: colors.selected },
  navLabel: { fontSize: 9, color: colors.muted, fontWeight: '600' },
  navLabelActive: { color: colors.brand, fontWeight: '800' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36 },
  section: { fontSize: 16, fontWeight: '800' },
  back: { minWidth: 37, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  profileCard: { padding: 16, gap: 10 },
  simulatorBar: { marginHorizontal: 16, marginBottom: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 12,
    backgroundColor: '#F0EAF6', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  simTitle: { gap: 2 },
  simTitleText: { fontSize: 12, fontWeight: '800', color: colors.brand },
  simCaption: { fontSize: 10, color: colors.muted },
});
