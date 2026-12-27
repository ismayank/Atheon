type Settings = { healthConnect: boolean; micEnabled: boolean };

/** A grant is invalidated on cancel, disable, or unmount, even if consent is later enabled again. */
export function captureGate() {
  let enabled = false, revision = 0;
  return {
    allow(value: boolean) { enabled = value; revision++; },
    cancel() { revision++; },
    begin() {
      if (!enabled) return null;
      const id = ++revision;
      return () => enabled && id === revision;
    },
  };
}
type Storage = {
  getItem<T>(key: string, fallback: T): Promise<T>;
  setItemStrict<T>(key: string, value: T): Promise<void>;
};

export function deviceConsent(userId: string | undefined, storage: Storage) {
  const key = `sensor-consent.v1.${userId}`;
  const listeners = new Set<() => void>();
  let settings: Settings & { consentError: string } = { healthConnect: false, micEnabled: false, consentError: '' };
  let revision = 0, writes = Promise.resolve();
  function publish(patch: Partial<typeof settings>) {
    settings = { ...settings, ...patch }; listeners.forEach(fn => fn());
  }
  return {
    get: () => settings,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    async load() {
      if (!userId) return;
      const version = revision;
      const saved = await storage.getItem(key, settings);
      if (revision === version) publish({ healthConnect: saved?.healthConnect === true, micEnabled: saved?.micEnabled === true });
    },
    set(name: keyof Settings, value: boolean) {
      if (!userId) return;
      const version = ++revision;
      publish({ [name]: value, consentError: '' });
      const { healthConnect, micEnabled } = settings;
      writes = writes.then(() => storage.setItemStrict(key, { healthConnect, micEnabled })).catch(() => {
        if (revision === version) publish({ consentError: 'Device access preferences could not be saved. Check device storage and try again.' });
      });
      return writes;
    },
  };
}
