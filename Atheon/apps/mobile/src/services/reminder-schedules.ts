export const reminderTimes = {
  water: { hour: 12, label: 'Water', body: 'Time for a water break.' },
  workout: { hour: 18, label: 'Workout', body: 'Time to check your workout plan.' },
  bedtime: { hour: 21, label: 'Bedtime', body: 'Time to wind down.' },
};
export type Reminder = keyof typeof reminderTimes;
const prefix = 'atheon.reminder.v1:';
const idFor = (owner: string, kind: Reminder) => `${prefix}${owner}:${kind}`;
export const belongsToOtherAccount = (id: string, owner?: string) =>
  id.startsWith(prefix) && !(owner && id.startsWith(`${prefix}${owner}:`));

type Scheduler = {
  list: () => Promise<string[]>;
  allow: () => Promise<boolean>;
  schedule: (identifier: string, kind: Reminder) => Promise<void>;
  cancel: (identifier: string) => Promise<void>;
};

export function createReminderSchedules(os: Scheduler, currentOwner: () => string | undefined) {
  let pending: Promise<unknown> = Promise.resolve();
  function enqueue<T>(work: () => Promise<T>) {
    const next = pending.then(work, work);
    pending = next.catch(() => {});
    return next;
  }
  function check(owner: string) {
    if (owner !== currentOwner()) throw new Error('Your account changed. Please reopen reminders.');
  }
  return {
    list: (owner: string) => enqueue(async () => {
      const ids = await os.list();
      check(owner);
      return (Object.keys(reminderTimes) as Reminder[]).filter(k => ids.includes(idFor(owner, k)));
    }),
    set: (owner: string, kind: Reminder, enabled: boolean) => enqueue(async () => {
      check(owner);
      const id = idFor(owner, kind);
      if (!enabled) { await os.cancel(id); return; }
      if (!await os.allow()) throw new Error('Notifications are disabled. Allow reminders in device settings, then try again.');
      check(owner);
      if (!(await os.list()).includes(id)) await os.schedule(id, kind);
      if (owner !== currentOwner()) { await os.cancel(id); check(owner); }
    }),
    keepOnly: (owner?: string) => enqueue(async () => {
      const ids = await os.list();
      await Promise.all(ids.filter(id => belongsToOtherAccount(id, owner)).map(id => os.cancel(id)));
    }),
  };
}
