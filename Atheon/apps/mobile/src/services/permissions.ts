import { Platform } from 'react-native';
import {
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
} from 'expo-audio';

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export type HealthSummary = {
  date?: string;
  steps: number | null;
  activeCalories: number | null;
  sleepMinutes: number | null;
  source: 'health-connect' | 'healthkit' | 'none';
};

export type PermissionResult = {
  state: PermissionState;
  message?: string;
  summary?: HealthSummary;
};

/**
 * Checks the current device microphone permission without prompting.
 */
export async function getMicrophoneStatus(): Promise<PermissionResult> {
  try {
    const res = await getRecordingPermissionsAsync();
    if (res.granted) return { state: 'granted' };
    if (res.status === 'denied') return { state: 'denied' };
    return { state: 'undetermined' };
  } catch {
    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.permissions?.query
    ) {
      try {
        const status = await navigator.permissions.query({
          name: 'microphone' as PermissionName,
        });
        if (status.state === 'granted') return { state: 'granted' };
        if (status.state === 'denied') return { state: 'denied' };
        return { state: 'undetermined' };
      } catch {
        return { state: 'undetermined' };
      }
    }
    return {
      state: 'unavailable',
      message: 'Microphone permission is unavailable on this device.',
    };
  }
}

/**
 * Prompts the user for real device microphone access.
 * On Web, uses expo-audio (falling back to getUserMedia) and immediately stops the stream track
 * so the mic stays off until voice logging starts.
 */
export async function requestMicrophoneAccess(): Promise<PermissionResult> {
  try {
    const res = await requestRecordingPermissionsAsync();
    if (res.granted) {
      return { state: 'granted', message: 'Microphone access granted.' };
    }
    return {
      state: 'denied',
      message: res.canAskAgain
        ? 'Microphone permission was denied.'
        : 'Microphone blocked in system settings. Enable it in Settings.',
    };
  } catch {
    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
        return { state: 'granted', message: 'Browser microphone access granted.' };
      } catch {
        return {
          state: 'denied',
          message: 'Microphone permission denied in browser.',
        };
      }
    }
    return {
      state: 'unavailable',
      message: 'Microphone is unavailable on this device.',
    };
  }
}

function getTodayRange() {
  const end = new Date();
  const start = new Date(end);
  start.setHours(0, 0, 0, 0);
  const date = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  return { start, end, date };
}

/**
 * Checks whether Health Connect (Android) or Apple HealthKit (iOS) is available
 * and already granted on the current device. Never throws on Web or Expo Go.
 */
export async function getHealthStatus(): Promise<PermissionResult> {
  if (Platform.OS === 'web') {
    return {
      state: 'unavailable',
      message: 'Health Connect / HealthKit requires a native Android or iOS dev build.',
    };
  }

  if (Platform.OS === 'android') {
    try {
      const hc = await import('react-native-health-connect');
      const sdkStatus = await hc.getSdkStatus();
      if (sdkStatus !== hc.SdkAvailabilityStatus.SDK_AVAILABLE) {
        return {
          state: 'unavailable',
          message: 'Health Connect is not installed or available on this Android device.',
        };
      }
      await hc.initialize();
      const granted = await hc.getGrantedPermissions();
      const hasSteps = granted.some(
        (p) => p.accessType === 'read' && p.recordType === 'Steps',
      );
      if (hasSteps) {
        const summary = await readAndroidHealthSummary(hc);
        return { state: 'granted', summary };
      }
      return { state: 'undetermined' };
    } catch {
      return {
        state: 'unavailable',
        message: 'Health Connect requires a native Android dev build.',
      };
    }
  }

  if (Platform.OS === 'ios') {
    try {
      const hk = await import('@kingstinct/react-native-healthkit');
      const available = await hk.isHealthDataAvailableAsync();
      if (!available) {
        return {
          state: 'unavailable',
          message: 'Apple Health is not available on this iOS device.',
        };
      }
      return { state: 'undetermined' };
    } catch {
      return {
        state: 'unavailable',
        message: 'Apple HealthKit requires a native iOS dev build.',
      };
    }
  }

  return { state: 'unavailable' };
}

/**
 * Requests real Health Connect (Android) or HealthKit (iOS) read permissions
 * and fetches today's steps, active calories, and sleep duration.
 */
export async function requestHealthAccess(includeSleep = true): Promise<PermissionResult> {
  if (Platform.OS === 'web') {
    return {
      state: 'unavailable',
      message: 'Health Connect / HealthKit requires a native Android or iOS dev build.',
    };
  }

  if (Platform.OS === 'android') {
    try {
      const hc = await import('react-native-health-connect');
      const sdkStatus = await hc.getSdkStatus();
      if (sdkStatus !== hc.SdkAvailabilityStatus.SDK_AVAILABLE) {
        return {
          state: 'unavailable',
          message: 'Health Connect is not installed on this device.',
        };
      }
      const initialized = await hc.initialize();
      if (!initialized) {
        return {
          state: 'unavailable',
          message: 'Could not initialize Health Connect.',
        };
      }
      const granted = await hc.requestPermission([
        { accessType: 'read', recordType: 'Steps' },
        { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
        ...(includeSleep ? [{ accessType: 'read', recordType: 'SleepSession' } as const] : []),
      ]);
      const hasAny = granted.length > 0;
      if (!hasAny) {
        return {
          state: 'denied',
          message: 'Health Connect permissions were not granted.',
        };
      }
      const summary = await readAndroidHealthSummary(hc, includeSleep);
      return {
        state: 'granted',
        message: 'Connected to Health Connect.',
        summary,
      };
    } catch {
      return {
        state: 'unavailable',
        message: 'Health Connect requires a native Android dev build.',
      };
    }
  }

  if (Platform.OS === 'ios') {
    try {
      const hk = await import('@kingstinct/react-native-healthkit');
      const available = await hk.isHealthDataAvailableAsync();
      if (!available) {
        return {
          state: 'unavailable',
          message: 'Apple Health is not available on this iOS device.',
        };
      }
      const ok = await hk.requestAuthorization({
        toRead: [
          'HKQuantityTypeIdentifierStepCount',
          'HKQuantityTypeIdentifierActiveEnergyBurned',
          ...(includeSleep ? ['HKCategoryTypeIdentifierSleepAnalysis' as const] : []),
        ],
      });
      if (!ok) {
        return {
          state: 'denied',
          message: 'Apple Health permissions were not granted.',
        };
      }
      const summary = await readIosHealthSummary(hk, includeSleep);
      return {
        state: 'granted',
        message: 'Connected to Apple Health.',
        summary,
      };
    } catch {
      return {
        state: 'unavailable',
        message: 'Apple HealthKit requires a native iOS dev build.',
      };
    }
  }

  return { state: 'unavailable' };
}

async function readAndroidHealthSummary(
  hc: typeof import('react-native-health-connect'),
  includeSleep = true,
): Promise<HealthSummary> {
  const { start, end, date } = getTodayRange();
  const timeRangeFilter = {
    operator: 'between' as const,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
  };

  let steps: number | null = null;
  let activeCalories: number | null = null;
  let sleepMinutes: number | null = null;

  try {
    const total = await hc.aggregateRecord({ recordType: 'Steps', timeRangeFilter });
    if (total.dataOrigins.length && Number.isFinite(total.COUNT_TOTAL)) steps = total.COUNT_TOTAL;
  } catch {
    steps = null;
  }

  try {
    const total = await hc.aggregateRecord({ recordType: 'ActiveCaloriesBurned', timeRangeFilter });
    const kcal = total.ACTIVE_CALORIES_TOTAL?.inKilocalories;
    if (total.dataOrigins.length && Number.isFinite(kcal)) activeCalories = Math.round(kcal);
  } catch {
    activeCalories = null;
  }

  try {
    if (includeSleep) {
      const total = await hc.aggregateRecord({ recordType: 'SleepSession', timeRangeFilter });
      if (total.dataOrigins.length) sleepMinutes = Math.round(total.SLEEP_DURATION_TOTAL / 60);
    }
  } catch {
    sleepMinutes = null;
  }

  return { date, steps, activeCalories, sleepMinutes, source: 'health-connect' };
}

async function readIosHealthSummary(
  hk: typeof import('@kingstinct/react-native-healthkit'),
  includeSleep: boolean,
): Promise<HealthSummary> {
  const { start, end, date } = getTodayRange();
  let steps: number | null = null;
  let activeCalories: number | null = null;
  let sleepMinutes: number | null = null;

  try {
    const stats = await hk.queryStatisticsForQuantity(
      'HKQuantityTypeIdentifierStepCount',
      ['cumulativeSum'],
      { filter: { date: { startDate: start, endDate: end } }, unit: 'count' },
    );
    if (stats?.sumQuantity?.quantity != null) {
      steps = Math.round(stats.sumQuantity.quantity);
    }
  } catch {
    steps = null;
  }

  try {
    const stats = await hk.queryStatisticsForQuantity(
      'HKQuantityTypeIdentifierActiveEnergyBurned',
      ['cumulativeSum'],
      { filter: { date: { startDate: start, endDate: end } }, unit: 'kcal' },
    );
    if (stats?.sumQuantity?.quantity != null) {
      activeCalories = Math.round(stats.sumQuantity.quantity);
    }
  } catch {
    activeCalories = null;
  }

  try {
    if (includeSleep) {
      const samples = await hk.queryCategorySamples(
        'HKCategoryTypeIdentifierSleepAnalysis',
        { filter: { date: { startDate: start, endDate: end } }, limit: 0 },
      );
      // Exclude in-bed/awake samples; merge overlapping observations from different devices.
      const intervals = samples.filter(s => [1, 3, 4, 5].includes(s.value)).map(s => [
        Math.max(start.getTime(), s.startDate.getTime()), Math.min(end.getTime(), s.endDate.getTime()),
      ]).sort(([a], [b]) => a - b);
      let cursor = start.getTime();
      let total = 0;
      for (const [a, b] of intervals) {
        total += Math.max(0, b - Math.max(cursor, a));
        cursor = Math.max(cursor, b);
      }
      if (intervals.length) sleepMinutes = Math.round(total / 60000);
    }
  } catch {
    sleepMinutes = null;
  }

  return { date, steps, activeCalories, sleepMinutes, source: 'healthkit' };
}
