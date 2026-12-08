import * as SecureStore from 'expo-secure-store';
import { preview } from '../supabase';
import { notifications } from './reminders';

export const coupleChannel = 'avisos-do-casal';
const remoteAvailable = !preview && process.env.EXPO_PUBLIC_STELLARDO_REMOTE_ALERTS === 'true';
const keyFor = id => 'stellardo.couplePush.' + id;

export async function hasCouplePush(id) {
  return remoteAvailable && Boolean(await SecureStore.getItemAsync(keyFor(id)));
}

export async function enableCouplePush(api, id) {
  if (!remoteAvailable) return false;
  const library = await notifications();
  const { data: token } = await library.getExpoPushTokenAsync();
  await api('notifications/device', { type: 'register', token });
  await SecureStore.setItemAsync(keyFor(id), token);
  return true;
}

export async function revokeCouplePush(api, id) {
  if (!remoteAvailable || !id) return;
  const key = keyFor(id);
  const token = await SecureStore.getItemAsync(key);
  if (!token) return;
  await api('notifications/device', { type: 'unregister', token });
  await SecureStore.deleteItemAsync(key);
}
