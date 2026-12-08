import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronLeft, Eye, EyeOff } from 'lucide-react-native';
import { Hero } from './screens';
import { Button, Card, Field, Label, colors } from './ui';

export function AuthGate({ onBack, onAuthenticate, onReset, onSavePassword, onCancelRecovery,
  recovering = false, initialMode = 'signup', externalMessage = '' }) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const signup = mode === 'signup';
  const reset = mode === 'reset' && !recovering;
  const [confirmation, setConfirmation] = useState('');
  const EyeIcon = visible ? EyeOff : Eye;

  async function submit() {
    if (pending) return;
    if (!recovering && signup && name.trim().length < 2) return setMessage('Informe seu nome.');
    const address = email.trim().toLowerCase();
    if (!recovering && !/^\S+@\S+\.\S+$/.test(address)) return setMessage('Informe um e-mail válido.');
    if (!reset && password.length < 8) return setMessage('Digite uma senha de pelo menos 8 caracteres.');
    if (recovering && password !== confirmation) return setMessage('As senhas precisam ser iguais.');
    setPending(true);
    setMessage('');
    try {
      if (recovering) await onSavePassword(password);
      else if (reset) setMessage(await onReset(address));
      else setMessage(await onAuthenticate({ signup, name: name.trim(), email: address, password }) || '');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setPending(false);
    }
  }

  return <>
    {!!onBack && <Pressable accessibilityRole="button" accessibilityLabel="Voltar para Início" onPress={onBack} style={styles.back}>
      <ChevronLeft size={18} color={colors.brand} /><Label style={styles.link}>Voltar ao Início</Label>
    </Pressable>}
    <Hero signup />
    <Card style={styles.card}>
      {!recovering && !reset && <View style={styles.switcher}>
        {[['login', 'Entrar'], ['signup', 'Criar conta']].map(([value, title]) => <Pressable key={value}
          accessibilityRole="button" accessibilityState={{ selected: mode === value }}
          onPress={() => { setMode(value); setMessage(''); }} style={[styles.tab, value === mode && styles.activeTab]}>
          <Label style={[styles.tabLabel, value === mode && styles.link]}>{title}</Label>
        </Pressable>)}
      </View>}
      <Label accessibilityRole="header" style={styles.heading}>{recovering ? 'Defina uma nova senha' :
        reset ? 'Recuperar senha' : signup ? 'Crie sua conta' : 'Entre na sua conta'}</Label>
      {signup && !recovering && <Field title="Nome" value={name} onChangeText={setName} placeholder="Seu nome" autoCapitalize="words" autoComplete="name" />}
      {!recovering && <Field title="E-mail" value={email} onChangeText={setEmail} placeholder="seuemail@exemplo.com"
        keyboardType="email-address" autoCapitalize="none" autoComplete="email" />}
      {!reset && <View>
        <Field title={recovering ? 'Nova senha' : 'Senha'} value={password} onChangeText={setPassword}
          placeholder={signup || recovering ? 'Pelo menos 8 caracteres' : 'Sua senha'}
          secureTextEntry={!visible} autoCapitalize="none" autoComplete={signup || recovering ? 'new-password' : 'current-password'} />
        <Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Ocultar senha' : 'Mostrar senha'} onPress={() => setVisible(value => !value)}
          style={styles.eye}><EyeIcon size={18} color={colors.muted} /></Pressable>
      </View>}
      {recovering && <Field title="Confirme a nova senha" value={confirmation} onChangeText={setConfirmation}
        secureTextEntry={!visible} autoCapitalize="none" autoComplete="new-password" />}
      {!!(message || externalMessage) && <Label accessibilityLiveRegion="polite" style={styles.feedback}>{message || externalMessage}</Label>}
      <Button onPress={submit} disabled={pending}>{pending ? 'Aguarde…' : recovering ? 'Salvar senha' :
        reset ? 'Enviar link' : signup ? 'Criar conta' : 'Entrar'}</Button>
      {recovering ? <Button secondary disabled={pending} onPress={onCancelRecovery}>Cancelar</Button> : !signup &&
        <Pressable accessibilityRole="button" disabled={pending} style={styles.back} onPress={() => {
          setMode(reset ? 'login' : 'reset');
          setPassword('');
          setMessage('');
        }}>
          <Label style={styles.link}>{reset ? 'Voltar para entrar' : 'Esqueci minha senha'}</Label>
        </Pressable>}
    </Card>
  </>;
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 34, alignSelf: 'flex-start' },
  link: { color: colors.brand, fontWeight: '800' },
  card: { padding: 16, gap: 13 },
  heading: { fontWeight: '800', fontSize: 21, letterSpacing: -0.4 },
  switcher: { flexDirection: 'row', borderRadius: 12, padding: 3, gap: 3, backgroundColor: colors.subtle },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 38, borderRadius: 9 },
  activeTab: { backgroundColor: colors.panel },
  tabLabel: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  eye: { width: 44, height: 48, position: 'absolute', right: 2, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  feedback: { color: colors.brand, lineHeight: 19 },
});
