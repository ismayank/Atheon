import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { currentApiSession } from './api-hooks';
import { belongsToOtherAccount, createReminderSchedules, reminderTimes } from './reminder-schedules';

export const nativeReminders = (Platform.OS === 'android' || Platform.OS === 'ios') &&
  !!requireOptionalNativeModule('ExpoNotificationScheduler');
const channelId = 'daily-reminders';
let reminderOwner: string | undefined;
const activeOwner = () => currentApiSession()?.user.id === reminderOwner ? reminderOwner : undefined;
let modulePromise: Promise<typeof import('expo-notifications')> | undefined;
function notifications() {
  return modulePromise ??= import('expo-notifications').then(n => {
    n.setNotificationHandler({
      handleNotification: async notification => {
        const visible = !belongsToOtherAccount(notification.request.identifier, activeOwner());
        return { shouldShowBanner: visible, shouldShowList: visible, shouldPlaySound: false, shouldSetBadge: false };
      },
    });
    return n;
  });
}
export const reminders = createReminderSchedules({
  list: async () => !nativeReminders ? [] : (await (await notifications()).getAllScheduledNotificationsAsync()).map(x => x.identifier),
  cancel: async id => (await notifications()).cancelScheduledNotificationAsync(id),
  allow: async () => {
    const n = await notifications();
    if (Platform.OS === 'android') {
      const channel = await n.setNotificationChannelAsync(channelId, { name: 'Daily reminders', importance: n.AndroidImportance.DEFAULT });
      if (!channel || channel.importance === n.AndroidImportance.NONE) return false;
    }
    const before = await n.getPermissionsAsync();
    return before.granted || (before.canAskAgain && (await n.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: false, allowBadge: false },
    })).granted);
  },
  schedule: async (identifier, kind) => {
    const n = await notifications();
    await n.scheduleNotificationAsync({
      identifier,
      content: { title: 'Atheon reminder', body: reminderTimes[kind].body },
      trigger: { type: n.SchedulableTriggerInputTypes.DAILY, hour: reminderTimes[kind].hour, minute: 0, channelId },
    });
  },
}, activeOwner);

export function activateReminderOwner(owner?: string) {
  reminderOwner = owner;
  return reminders.keepOnly(owner);
}
