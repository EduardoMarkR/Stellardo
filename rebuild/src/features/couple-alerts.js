import React, { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Bell, ShoppingBasket, Target } from 'lucide-react-native';
import { CoupleHero, EmptyCouple, EntryRow, tones } from '../couple-ui';
import { preview } from '../supabase';
import { notifications } from './reminders';
import { coupleChannel as channel, enableCouplePush, hasCouplePush } from './couple-push';
import { Button, Card, Copy } from './ui';

let scheduled = Promise.resolve();

async function enableDeviceAlerts() {
  const library = await notifications();
  await library.setNotificationChannelAsync(channel, { name: 'Avisos do casal', importance: library.AndroidImportance.DEFAULT });
  const current = await library.getPermissionsAsync();
  return current.granted || (await library.requestPermissionsAsync()).granted;
}

export function useCoupleAlerts(activity, profile) {
  const viewer = profile?.id;
  const { refresh, data } = activity;
  useEffect(() => {
    if (!viewer) return undefined;
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => listener.remove();
  }, [viewer, refresh]);

  useEffect(() => {
    if (preview || !viewer || data?.viewer !== viewer || !data.events.length) return undefined;
    let active = true;
    scheduled = scheduled.catch(() => {}).then(async () => {
      if (!active || AppState.currentState !== 'active') return;
      const library = await notifications();
      if (!(await library.getPermissionsAsync()).granted) return;
      if (await hasCouplePush(viewer)) return;
      const key = 'stellardo.alerts.' + viewer;
      const shown = new Set(JSON.parse(await AsyncStorage.getItem(key) || '[]'));
      const incoming = data.events.filter(event => !event.read && !shown.has(event.id));
      if (!active || AppState.currentState !== 'active' || !incoming.length) return;
      await library.setNotificationChannelAsync(channel, { name: 'Avisos do casal', importance: library.AndroidImportance.DEFAULT });
      if (!active || AppState.currentState !== 'active') return;
      const title = incoming.length === 1 ? incoming[0].title : 'Novos avisos do casal';
      await library.scheduleNotificationAsync({
        content: { title, body: 'Abra o Stellardo para ver a atualização.' },
        trigger: { channelId: channel },
      });
      await AsyncStorage.setItem(key, JSON.stringify(data.events.map(event => event.id)));
    }).catch(() => {});
    return () => { active = false; };
  }, [viewer, data]);

  return data?.viewer === viewer ? data : null;
}

export function CoupleAlerts({ data, resource, open, api, user }) {
  const [message, setMessage] = useState('');
  const events = data?.events ?? [];
  const unread = events.filter(event => !event.read).length;
  async function mark(action) {
    try {
      await resource.write(action);
    } catch (error) {
      setMessage(error.message);
    }
  }
  return <>
    <CoupleHero title="Avisos do casal" subtitle="Novas listas, itens e conquistas de vocês." icon={Bell} tone={tones.blue} />
    {!!message && <Copy>{message}</Copy>}
    {!!resource.error && <Card><Copy error>{resource.error}</Copy><Button label="Atualizar avisos" onPress={resource.refresh} /></Card>}
    {data?.linked && !preview &&
      <Button secondary label="Ativar avisos no Android" onPress={async () => {
        try {
          if (!await enableDeviceAlerts()) {
            setMessage('Permissão recusada. Os avisos continuam disponíveis aqui no app.');
            return;
          }
          const enabled = await enableCouplePush(api, user.id).catch(() => false);
          setMessage(enabled ? 'Avisos ativados, inclusive com o Stellardo fechado.' :
            'Avisos no Android ativados enquanto o Stellardo estiver aberto.');
          await resource.refresh();
        } catch {
          setMessage('Você pode ativar os avisos nas configurações de notificações do Android.');
        }
      }} />}
    {unread > 0 && <Button secondary label="Marcar todos como lidos" onPress={() => mark({ type: 'readAll' })} />}
    {events.map(event => {
      const market = event.kind === 'market';
      return <EntryRow key={event.id} title={event.title} description={event.actor + ' · ' + event.detail}
        icon={market ? ShoppingBasket : Target} tone={market ? tones.gold : tones.plum}
        selected={!event.read} onPress={async () => {
          if (!event.read) await mark({ type: 'read', id: event.id });
          open(market ? 'market' : 'coupleGoals');
        }} />;
    })}
    {data && !events.length && <EmptyCouple icon={Bell} tone={tones.blue}
      title={data.linked ? 'Sem avisos por enquanto' : 'Vinculem suas contas'}
      description={data.linked ? 'Os avisos sobre listas e metas aparecem aqui quando a outra pessoa fizer uma atualização importante.' :
        'Os avisos compartilhados ficam disponíveis depois que vocês aceitarem o convite do casal.'} />}
    {data && !data.linked && <Button label="Abrir Compartilhados" onPress={() => open('shared')} />}
  </>;
}
