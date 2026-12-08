import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';
import { cancelAccountReminders } from './features/reminders';
import { revokeCouplePush } from './features/couple-push';
import { callbackUrl, confirmLink, preview, request, supabase } from './supabase';

export function useAccount() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [initialized, setInitialized] = useState(preview || !supabase);
  const [checkingProfile, setCheckingProfile] = useState(false);
  const [problem, setProblem] = useState(null);
  const [recovering, setRecovering] = useState(false);
  const passwordDuringLogin = useRef(null);
  const sessionRef = useRef(null);
  const userId = session?.user.id;

  const resolveProfile = useCallback(async (active, password) => {
    setCheckingProfile(true);
    setProblem(null);
    try {
      const known = await request('session', active);
      const result = known.user ? known : await request('auth/profile', active, password ? { password } : {});
      if (sessionRef.current?.user.id === active.user.id) setProfile(result.user);
    } catch (error) {
      if (sessionRef.current?.user.id === active.user.id) setProblem(error);
    } finally {
      if (sessionRef.current?.user.id === active.user.id) setCheckingProfile(false);
    }
  }, []);

  useEffect(() => {
    if (preview || !supabase) return undefined;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, active) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      if (event === 'SIGNED_OUT') setRecovering(false);
      if (sessionRef.current?.user.id !== active?.user.id) {
        setProfile(null);
        setProblem(null);
        setCheckingProfile(Boolean(active));
      }
      sessionRef.current = active;
      setSession(active);
      setInitialized(true);
    });
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') void supabase.auth.startAutoRefresh();
      else void supabase.auth.stopAutoRefresh();
    });
    const open = url => confirmLink(url).catch(setProblem);
    const link = Linking.addEventListener('url', event => open(event.url));
    Linking.getInitialURL().then(open).catch(setProblem);
    return () => { subscription.unsubscribe(); appState.remove(); link.remove(); };
  }, []);

  useEffect(() => {
    if (!userId || recovering) return;
    const active = sessionRef.current;
    const draft = passwordDuringLogin.current;
    passwordDuringLogin.current = null;
    void resolveProfile(active, draft?.email === active.user.email ? draft.password : undefined);
  }, [userId, recovering, resolveProfile]);

  async function authenticate({ signup, name, email, password }) {
    if (preview) return 'Simulação concluída. Nenhum dado foi enviado.';
    if (!supabase) throw new Error('A conexão do Stellardo ainda precisa ser configurada.');
    passwordDuringLogin.current = { email, password };
    try {
      const { data, error } = signup ? await supabase.auth.signUp({
        email, password, options: { data: { name }, emailRedirectTo: callbackUrl },
      }) : await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        if (error.code === 'email_not_confirmed') throw new Error('Confirme seu e-mail pelo link recebido para entrar.');
        if (error.code === 'invalid_credentials') throw new Error('Confira o e-mail e a senha.');
        throw error;
      }
      if (signup && !data.session) {
        passwordDuringLogin.current = null;
        return 'Confira seu e-mail para confirmar o cadastro.';
      }
    } catch (error) {
      passwordDuringLogin.current = null;
      throw error;
    }
  }

  async function signOut() {
    const active = sessionRef.current;
    if (active && profile) await Promise.race([
      revokeCouplePush((path, body) => request(path, { ...active, profile }, body), profile.id).catch(() => {}),
      new Promise(resolve => setTimeout(resolve, 1500)),
    ]);
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) setProblem(error);
    else if (profile) await cancelAccountReminders(profile.id).catch(() => {});
  }

  async function requestPasswordReset(email) {
    if (preview) return 'Simulação concluída. Nenhum e-mail foi enviado.';
    if (!supabase) throw new Error('A conexão do Stellardo ainda precisa ser configurada.');
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: callbackUrl });
    if (error) throw new Error(error.status === 429 ? 'Aguarde antes de pedir outro link.' :
      'Não foi possível solicitar o link. Tente novamente.');
    return 'Se o e-mail estiver cadastrado, você receberá um link. Abra-o neste celular.';
  }

  async function setNewPassword(password) {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      if (error.code === 'same_password') throw new Error('Escolha uma senha diferente da anterior.');
      if (error.code === 'weak_password') throw new Error('Escolha uma senha mais forte.');
      throw new Error('Não foi possível salvar a senha. Tente novamente.');
    }
    setRecovering(false);
  }

  const api = useCallback((path, body, roomToken) => {
    const active = sessionRef.current;
    if (!active || !profile) throw new Error('Entre na sua conta para continuar.');
    return request(path, { ...active, profile }, body, roomToken);
  }, [profile]);

  return { initialized, checkingProfile, profile, session, problem, recovering, authenticate, signOut, api,
    requestPasswordReset, setNewPassword,
    retry: password => resolveProfile(sessionRef.current, password) };
}
