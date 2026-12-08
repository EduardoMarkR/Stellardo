import { preview } from '../supabase';

const channel = 'datas-especiais';
let library;
export function notifications() {
  library ??= import('expo-notifications').then(module => {
    module.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
    return module;
  });
  return library;
}

export async function allowReminders() {
  if (preview) return false;
  const Notifications = await notifications();
  await Notifications.setNotificationChannelAsync(channel, { name: 'Datas especiais', importance: Notifications.AndroidImportance.DEFAULT });
  const state = await Notifications.getPermissionsAsync();
  return state.granted || (await Notifications.requestPermissionsAsync()).granted;
}

export async function remindersAllowed() {
  if (preview) return false;
  const Notifications = await notifications();
  return (await Notifications.getPermissionsAsync()).granted;
}

function occurrences(event, now) {
  const [year, month, day] = event.date.split('-').map(Number);
  const start = event.yearly ? Math.max(now.getFullYear(), year) : year;
  const reminders = [];
  for (let current = start; current <= start + (event.yearly ? 3 : 0); current++) {
    const date = new Date(current, month - 1, day, 9);
    if (date.getMonth() !== month - 1) continue;
    date.setDate(date.getDate() - event.lead);
    if (date > now) reminders.push(date);
  }
  return reminders.slice(0, event.yearly ? 2 : 1);
}

let pending = Promise.resolve();

export function syncReminders(account, events) {
  if (preview) return Promise.resolve();
  pending = pending.catch(() => {}).then(async () => {
    const Notifications = await notifications();
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.setNotificationChannelAsync(channel, { name: 'Datas especiais', importance: Notifications.AndroidImportance.DEFAULT });
    const now = new Date();
    const desired = events.flatMap(event => occurrences(event, now).map(date => ({
      event, date, key: [event.id, +date, event.name, event.lead].join('|'),
    }))).sort((a, b) => a.date - b.date).slice(0, 50);
    const existing = (await Notifications.getAllScheduledNotificationsAsync()).filter(item => item.content.data?.stellardoAccount === account);
    const keys = new Set(desired.map(item => item.key));
    for (const { event, date, key } of desired) {
      if (existing.some(item => item.content.data.stellardoReminder === key)) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Stellardo · Datas especiais', body: event.lead ? 'Está chegando: ' + event.name : 'Hoje: ' + event.name,
          data: { stellardoAccount: account, stellardoReminder: key } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: channel },
      });
    }
    await Promise.all(existing.filter(item => !keys.has(item.content.data.stellardoReminder))
      .map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
  });
  return pending;
}

export function cancelAccountReminders(account) {
  if (preview) return Promise.resolve();
  pending = pending.catch(() => {}).then(async () => {
    const Notifications = await notifications();
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(existing.filter(item => item.content.data?.stellardoAccount === account)
      .map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
  });
  return pending;
}
