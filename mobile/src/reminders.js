import * as Notifications from 'expo-notifications';

const channel = 'datas-especiais';
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function allowReminders() {
  await Notifications.setNotificationChannelAsync(channel, { name: 'Datas especiais', importance: Notifications.AndroidImportance.DEFAULT });
  const state = await Notifications.getPermissionsAsync();
  return state.granted || (await Notifications.requestPermissionsAsync()).granted;
}

export async function remindersAllowed() {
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
  pending = pending.catch(() => {}).then(async () => {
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
  pending = pending.catch(() => {}).then(async () => {
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(existing.filter(item => item.content.data?.stellardoAccount === account)
      .map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
  });
  return pending;
}
