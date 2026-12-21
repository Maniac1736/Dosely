import * as Notifications from 'expo-notifications';
import { router, usePathname } from 'expo-router';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useNow } from '@/hooks/use-now';
import {
  applyNotificationTexts,
  exactAlarmsAllowed,
  notificationPermission,
  notificationsSupported,
  type NotificationPermission,
} from '@/lib/notifications';

import {
  cancelDoseReminders,
  dueDoseReminders,
  handleDoseResponse,
  scheduleDoseReminders,
  type DoseTarget,
  type DueReminder,
} from './dose-reminders';
import { useFamilyData } from './family-data';
import { usePreferences } from './preferences';
import { isActive, isoDateOf } from './schedule';
import { useSession } from './session';

type DoseReminders = {
  /** Null until checked. Checked again whenever the app comes back. */
  permission: NotificationPermission | null;
  /**
   * Android 12+: whether reminders come at the exact minute ("Alarms & reminders" allowed).
   * Always true on iOS. Null until checked.
   */
  exactAlarms: boolean | null;
  /** Checks both again, e.g. after asking. */
  refreshPermission: () => void;
  /** The dose a tap on a reminder opened Today for, until Today is done with it. */
  target: DoseTarget | null;
  clearTarget: () => void;
};

const DoseRemindersContext = createContext<DoseReminders | null>(null);

/** Reminder dates are kept as text in the key; this turns them back into dates. */
function revive(key: string): DueReminder[] {
  return (JSON.parse(key) as (Omit<DueReminder, 'at'> & { at: string })[]).map((r) => ({
    ...r,
    at: new Date(r.at),
  }));
}

/**
 * Keeps the current user's dose reminders in step with their medicines and doses:
 * rescheduled whenever a medicine is added, changed, stopped or deleted, a dose is marked
 * (which also cancels its follow-up), the reminder settings change, the day changes, the
 * user logs in, and when the app comes back (topping up the next few days). Logging out,
 * or leaving the family, cancels them all.
 *
 * Also handles taps on a reminder while the app runs (and the one that opened it): Taken
 * and Snooze straight away, and the reminder itself or Skip by opening Today with that
 * dose. Offers the "Dosely will remind you" screen once there is a medicine to remind.
 */
export function DoseRemindersProvider({ children }: PropsWithChildren) {
  const { t } = useTranslation();
  const { status, user } = useSession();
  const { medicines, logs, loaded } = useFamilyData();
  const { loaded: prefsLoaded, doseReminders: prefs, setDoseReminders } = usePreferences();
  const pathname = usePathname();
  const now = useNow();
  const today = isoDateOf(now);
  const uid = status === 'ready' ? (user?.uid ?? null) : null;

  const [foregrounds, setForegrounds] = useState(0);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setForegrounds((n) => n + 1);
    });
    return () => subscription.remove();
  }, []);

  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  const [exactAlarms, setExactAlarms] = useState<boolean | null>(null);
  const [checks, setChecks] = useState(0);
  const refreshPermission = useCallback(() => setChecks((n) => n + 1), []);
  useEffect(() => {
    let cancelled = false;
    notificationPermission()
      .then((p) => {
        if (!cancelled) setPermission(p);
      })
      .catch(() => {});
    exactAlarmsAllowed()
      .then((allowed) => {
        if (!cancelled) setExactAlarms(allowed);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [foregrounds, checks]);

  // The texts are in the chosen language, so a new language reschedules everything.
  const dueKey = useMemo(
    () => (uid && loaded ? JSON.stringify(dueDoseReminders(t, medicines, logs, uid, today)) : null),
    [t, uid, loaded, medicines, logs, today]
  );

  // The channel names and the I took it / Snooze / Skip buttons follow the language too.
  useEffect(() => {
    applyNotificationTexts().catch(() => {});
  }, [t]);

  // Schedule (or cancel) whenever anything they depend on changes.
  useEffect(() => {
    if (!notificationsSupported || !prefsLoaded) return;
    if (status === 'signedOut' || status === 'needsFamily') {
      cancelDoseReminders().catch(() => {});
      return;
    }
    if (dueKey === null) return;
    scheduleDoseReminders(revive(dueKey), prefs).catch((e) =>
      console.warn('Could not schedule dose reminders', e)
    );
    // Also when exact alarms are turned on: reminders already set stay inexact until then.
  }, [status, dueKey, prefsLoaded, prefs, permission, exactAlarms, foregrounds]);

  // Taps on a reminder while the app runs, and the one that opened it.
  const [target, setTarget] = useState<DoseTarget | null>(null);
  useEffect(() => {
    if (!notificationsSupported) return;
    const handle = (response: Notifications.NotificationResponse) =>
      handleDoseResponse(response)
        .then((t) => {
          if (t) setTarget(t);
        })
        .catch((e) => console.warn('Could not handle the dose reminder', e));
    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    const last = Notifications.getLastNotificationResponse();
    if (last) handle(last);
    return () => subscription.remove();
  }, []);

  // Open Today for it once the app is ready (the tabs only exist once logged in).
  const ready = status === 'ready' && loaded;
  useEffect(() => {
    if (!target || !ready || pathname === '/') return;
    try {
      router.navigate('/');
    } catch (e) {
      console.warn('Could not open Today', e);
    }
  }, [target, ready, pathname]);

  // Once there is a medicine to remind about, explain reminders before the phone asks,
  // once per device. Only on Today, so it never lands on top of Add prescription.
  const hasTimedMedicine = useMemo(
    () =>
      medicines.some(
        (m) =>
          m.ownerUid === uid && !m.anyTime && m.schedule.type !== 'asNeeded' && isActive(m, today)
      ),
    [medicines, uid, today]
  );
  useEffect(() => {
    if (!ready || !prefsLoaded || prefs.asked || !prefs.enabled) return;
    if (!hasTimedMedicine || permission !== 'undecided' || pathname !== '/' || target) return;
    setDoseReminders({ asked: true });
    router.push('/reminders-intro');
  }, [ready, prefsLoaded, prefs, hasTimedMedicine, permission, pathname, target, setDoseReminders]);

  const value: DoseReminders = {
    permission,
    exactAlarms,
    refreshPermission,
    target,
    clearTarget: () => setTarget(null),
  };

  return <DoseRemindersContext value={value}>{children}</DoseRemindersContext>;
}

export function useDoseReminders(): DoseReminders {
  const reminders = use(DoseRemindersContext);
  if (!reminders) throw new Error('useDoseReminders must be used inside <DoseRemindersProvider>');
  return reminders;
}
