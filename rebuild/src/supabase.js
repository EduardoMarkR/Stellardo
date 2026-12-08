import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, processLock } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, '');
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
const configured = /^https:\/\/[^\s/]+$/.test(url || '') &&
  Boolean(key && key.split('.').length === 3);
export const preview = process.env.EXPO_PUBLIC_STELLARDO_PREVIEW === 'true';
export const callbackUrl = 'stellardo://auth/confirm';

export const supabase = configured ? createClient(url, key, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    lock: processLock,
    flowType: 'pkce',
  },
}) : null;

export async function request(path, session, body, roomToken) {
  const headers = { Apikey: key, Authorization: 'Bearer ' + key };
  if (session?.access_token) headers['X-Stellardo-Supabase'] = 'Bearer ' + session.access_token;
  if (session?.profile) headers['X-Stellardo-Account'] = session.profile.id;
  if (roomToken) headers['X-Stellardo-Authorization'] = 'Bearer ' + roomToken;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(url + '/functions/v1/stellardo/api/' + path, {
      method: body === undefined ? 'GET' : 'POST', headers, credentials: 'omit',
      body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || 'Não foi possível concluir a solicitação.'), { status: response.status, code: data.code });
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw new Error('Não foi possível acessar o Stellardo. Verifique a conexão e tente novamente.');
  } finally {
    clearTimeout(timeout);
  }
}

export async function confirmLink(link) {
  if (!link || ![callbackUrl + '?', callbackUrl + '#'].some(prefix => link.startsWith(prefix))) return;
  const parsed = new URL(link);
  const fragment = new URLSearchParams(parsed.hash.slice(1));
  if (parsed.searchParams.has('error') || fragment.has('error')) {
    throw new Error('O link já foi usado ou expirou. Abra o e-mail mais recente.');
  }
  const code = parsed.searchParams.get('code');
  if (!code) return;
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw new Error('O link já foi usado ou expirou. Abra o e-mail mais recente.');
}
