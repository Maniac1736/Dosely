import * as Notifications from 'expo-notifications';
import { usePathname } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  AppState,
  PanResponder,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useDoseReminders } from '@/data/dose-reminder-data';
import {
  clearLoggedDose,
  doseLoggedOnServer,
  followUpMinutes,
  doseReminderLine,
  doseReminderTitle,
  snoozeDose,
  snoozedDoses,
  snoozeMinutes,
} from '@/data/dose-reminders';
import { canMarkDose, hasDueTime } from '@/data/dose-timing';
import { useFamilyData } from '@/data/family-data';
import { addDays } from '@/data/format';
import { onDoseSkipped } from '@/data/notification-responses';
import { usePreferences } from '@/data/preferences';
import { isoDateOf, memberDosesOn } from '@/data/schedule';
import { useSession } from '@/data/session';
import type { SkipDetails } from '@/data/skip-reasons';
import type { Dose } from '@/data/types';
import { useDoseAction } from '@/hooks/use-dose-action';
import { useNow } from '@/hooks/use-now';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useShadows, useTheme } from '@/hooks/use-theme';
import { notificationsSupported, showInAppWhileOpen } from '@/lib/notifications';

import { Button } from './button';
import { FormError } from './form-error';
import { MedicineIcon } from './medicine-icon';
import { SkipSheet } from './skip-sheet';
import { ThemedText } from './themed-text';
import { useToast } from './toast';

const MINUTE = 60_000;
/** How far back a dose not marked yet still gets the in-app reminder. */
const LOOK_BACK_HOURS = 12;
/** A swipe this far (or a quick flick) puts the reminder away. */
const SWIPE_AWAY = 80;
/**
 * Screens opened over the app (see the root layout's modals). The reminder steps aside while
 * one is open, so it never sits on top of Water, Add prescription or a form, and comes back
 * when it closes.
 */
const OVER_APP_ROUTES = [
  '/water',
  '/prescription-new',
  '/prescription-edit',
  '/medicine-form',
  '/profile-edit',
  '/reminders-intro',
  '/episode/',
];

/**
 * Dosely's own reminder at the top of the screen, on every screen, while the app is open.
 * It takes the place of the system banner for dose reminders (see showInAppWhileOpen), and
 * also shows, when the app opens or comes back, a dose of mine that came due meanwhile and
 * isn't marked yet (up to LOOK_BACK_HOURS back).
 *
 * "I took it" marks it taken (the same as on Today); "Snooze 15 min" brings it back in 15
 * minutes, as a notification too; "Skip" asks why in a sheet. It stays until one of those,
 * or until swiped away, which snoozes it. Several at once are stacked with "+1 more": the
 * dose whose notification was tapped first (it opened the app), then earliest first. With
 * Reduce Motion it appears without sliding. It waits while a screen opened over the app is
 * open (OVER_APP_ROUTES); the system banner shows meanwhile.
 */
export function DoseReminderPopup() {
  const { t } = useTranslation();
  const { status, user, family } = useSession();
  const { medicines, logs, loaded } = useFamilyData();
  const { doseReminders: prefs } = usePreferences();
  const { tappedDoseId } = useDoseReminders();
  const toast = useToast();

  // A reminder's Skip, tapped in the notification while the app is open.
  useEffect(
    () => onDoseSkipped((medicine) => toast(t('notifications.skipped', { medicine }))),
    [toast, t]
  );
  const uid = status === 'ready' && loaded ? (user?.uid ?? null) : null;
  const active = notificationsSupported && uid !== null && prefs.enabled;
  const pathname = usePathname();
  const covered = OVER_APP_ROUTES.some((route) => pathname.startsWith(route));

  // The minute clock, nudged forward when a reminder arrives so it shows straight away.
  const minute = useNow();
  const [nudged, setNudged] = useState(0);
  const now = Math.max(minute, nudged);

  // Snoozed doses (from here or the notification's button) wait until their time.
  const [snoozes, setSnoozes] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    snoozedDoses()
      .then((saved) => {
        if (!cancelled) setSnoozes(saved);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // Read again on each minute, which also covers coming back to the app.
  }, [active, minute]);

  // While it can show them, dose reminders don't also come as a banner. It only shows doses
  // with a set time, so a reminder for a medicine taken any time of day still comes as one,
  // and so does every reminder while it has stepped aside for a screen over the app.
  useEffect(() => {
    if (!active || covered) return;
    showInAppWhileOpen((data) => data.kind === 'dose' && data.uid === uid && data.anyTime !== '1');
    return () => showInAppWhileOpen(null);
  }, [active, covered, uid]);

  useEffect(() => {
    if (!active) return;
    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      const data = (notification.request.content.data ?? {}) as Record<string, unknown>;
      if (data.kind !== 'dose') return;
      // A snoozed reminder or follow-up arriving: show it now, not at the next minute.
      if (typeof data.doseId === 'string') {
        const doseId = data.doseId;
        setSnoozes((s) => {
          const rest = { ...s };
          delete rest[doseId];
          return rest;
        });
      }
      setNudged(Date.now());
    });
    return () => subscription.remove();
  }, [active]);

  const due = useMemo(() => {
    if (!active || !uid) return [];
    const today = isoDateOf(now);
    const since = now - LOOK_BACK_HOURS * 60 * MINUTE;
    return [addDays(today, -1), today]
      .flatMap((date) => memberDosesOn(medicines, logs, uid, date))
      .filter((dose) => {
        const at = new Date(dose.scheduledAt).getTime();
        return (
          dose.status === 'pending' &&
          hasDueTime(dose) &&
          at <= now &&
          at > since &&
          canMarkDose(dose, now) &&
          (snoozes[dose.id] ?? 0) <= now
        );
      })
      .sort((a, b) =>
        a.id === tappedDoseId ? -1 : b.id === tappedDoseId ? 1 : a.scheduledAt.localeCompare(b.scheduledAt)
      );
  }, [active, uid, medicines, logs, now, snoozes, tappedDoseId]);

  // A dose that came due while the app was away (closed or in the background) has its log
  // looked up on the server before it shows: the listener can be behind just then, and the
  // dose may have been marked meanwhile on another phone. (One marked from a reminder on
  // this phone already shows as marked; see data/dose-marks.) Looked up again each time the
  // app comes back. A dose found logged never shows, and its reminders, follow-up included,
  // are cancelled. If the server can't be reached, the listener's word stands. A dose that
  // comes due while the app is open shows straight away.
  const familyId = family?.id ?? null;
  const [activeSince, setActiveSince] = useState(() => Date.now());
  const [checked, setChecked] = useState<Record<string, 'open' | 'logged'>>({});
  // Lookups asked for, and which time back they belong to (answers from before don't count).
  const asked = useRef(new Set<string>());
  const round = useRef(0);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      round.current += 1;
      asked.current = new Set();
      setChecked({});
      setActiveSince(Date.now());
    });
    return () => subscription.remove();
  }, []);
  const cameDueAway = (dose: Dose) => new Date(dose.scheduledAt).getTime() < activeSince;
  useEffect(() => {
    if (!familyId) return;
    for (const dose of due) {
      if (!cameDueAway(dose) || checked[dose.id] || asked.current.has(dose.id)) continue;
      asked.current.add(dose.id);
      const doseId = dose.id;
      const thisRound = round.current;
      doseLoggedOnServer(familyId, doseId).then((logged) => {
        if (thisRound !== round.current) return;
        if (logged) clearLoggedDose(doseId).catch((e) => console.warn('Could not clear the dose', e));
        setChecked((c) => ({ ...c, [doseId]: logged ? 'logged' : 'open' }));
      });
    }
    // cameDueAway only reads activeSince.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [familyId, due, checked, activeSince]);
  const ready = (dose: Dose) => !familyId || !cameDueAway(dose) || checked[dose.id] === 'open';
  const shown = due.filter((d) => checked[d.id] !== 'logged');
  // The first waits until its log has been looked up, so nothing flashes up and away.
  const first = shown[0] && ready(shown[0]) ? shown[0] : undefined;

  const { changeStatus, error } = useDoseAction();
  const [busy, setBusy] = useState(false);
  const [skipping, setSkipping] = useState<Dose | null>(null);

  const snooze = (dose: Dose) => {
    if (!uid) return;
    // Away at once; the saved snooze follows.
    setSnoozes((s) => ({ ...s, [dose.id]: Date.now() + snoozeMinutes() * MINUTE }));
    snoozeDose(dose, uid).catch((e) => console.warn('Could not snooze the dose', e));
    AccessibilityInfo.announceForAccessibility(t('popup.snoozedFor', { count: snoozeMinutes() }));
  };

  const take = async (dose: Dose) => {
    setBusy(true);
    await changeStatus(dose, 'taken');
    setBusy(false);
  };

  const skip = async (dose: Dose, details: SkipDetails | null) => {
    setSkipping(null);
    setBusy(true);
    await changeStatus(dose, 'skipped', details);
    setBusy(false);
  };

  if (!first && !skipping) return null;

  return (
    <>
      {first && !skipping && !covered ? (
        <Overlay>
          <ReminderCard
            key={first.id}
            dose={first}
            now={now}
            more={shown.length - 1}
            busy={busy}
            error={error}
            onTake={() => take(first)}
            onSnooze={() => snooze(first)}
            onSkip={() => setSkipping(first)}
          />
        </Overlay>
      ) : null}
      <SkipSheet dose={skipping} onSkip={skip} onClose={() => setSkipping(null)} />
    </>
  );
}

/**
 * Above everything: on iOS that needs its own window (screens opened as a sheet sit above
 * the app's main view); on Android the last view on the page is already on top.
 */
function Overlay({ children }: { children: ReactNode }) {
  const content = (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {children}
    </View>
  );
  return Platform.OS === 'ios' ? <FullWindowOverlay>{content}</FullWindowOverlay> : content;
}

function ReminderCard({
  dose,
  now,
  more,
  busy,
  error,
  onTake,
  onSnooze,
  onSkip,
}: {
  dose: Dose;
  now: number;
  more: number;
  busy: boolean;
  error: string | null;
  onTake: () => void;
  onSnooze: () => void;
  onSkip: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const shadows = useShadows();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();

  // Slides down from above the screen; swiping moves it, and far enough puts it away.
  const [offset] = useState(() => new Animated.ValueXY({ x: 0, y: reduceMotion ? 0 : -240 }));
  useEffect(() => {
    if (reduceMotion) {
      offset.setValue({ x: 0, y: 0 });
      return;
    }
    Animated.spring(offset, {
      toValue: { x: 0, y: 0 },
      useNativeDriver: true,
      bounciness: 4,
    }).start();
  }, [offset, reduceMotion]);

  const late = now - new Date(dose.scheduledAt).getTime() >= followUpMinutes() * MINUTE;
  const title = late
    ? t('reminders.followUpTitle', { medicine: dose.medicine.name })
    : doseReminderTitle(t, dose);
  const line = doseReminderLine(t, dose);

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${title}. ${line}`);
  }, [title, line]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        // Only a clear drag sideways or up, so the buttons still get their taps.
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 || g.dy < -12,
        onPanResponderMove: (_, g) => offset.setValue({ x: g.dx, y: Math.min(0, g.dy) }),
        onPanResponderRelease: (_, g) => {
          const sideways = Math.abs(g.dx) > SWIPE_AWAY || Math.abs(g.vx) > 0.8;
          const up = g.dy < -SWIPE_AWAY / 2 || g.vy < -0.8;
          if (sideways || up) {
            const to = sideways ? { x: Math.sign(g.dx || 1) * 500, y: 0 } : { x: 0, y: -300 };
            Animated.timing(offset, { toValue: to, duration: 160, useNativeDriver: true }).start(
              () => onSnooze()
            );
          } else {
            Animated.spring(offset, { toValue: { x: 0, y: 0 }, useNativeDriver: true }).start();
          }
        },
      }),
    [offset, onSnooze]
  );

  return (
    <Animated.View
      {...pan.panHandlers}
      accessibilityLiveRegion="assertive"
      // Swiping away is for fingers; screen readers get it as an action (and the button).
      accessibilityActions={[{ name: 'snooze', label: t('popup.snoozeMinutes', { count: snoozeMinutes() }) }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'snooze') onSnooze();
      }}
      style={[
        styles.wrap,
        { top: insets.top + Spacing.two },
        { transform: offset.getTranslateTransform() },
      ]}>
      {more > 0 ? (
        // The edge of the next one, peeking out underneath.
        <View style={[styles.peek, { backgroundColor: theme.backgroundSelected }]} />
      ) : null}
      <View style={[styles.card, { backgroundColor: theme.surface, boxShadow: shadows.object }]}>
        {/* The icon beside the words, both centred on each other; "+1 more" under them, so
            the title keeps the full width. */}
        <View style={styles.head}>
          <MedicineIcon id={dose.medicine.id} />
          <View style={styles.text}>
            <ThemedText type="item" accessibilityRole="header">
              {title}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {line}
            </ThemedText>
            {more > 0 ? (
              <View style={[styles.more, { backgroundColor: theme.tintSoft }]}>
                <ThemedText type="smallBold" themeColor="onTintSoft">
                  {t('popup.more', { count: more })}
                </ThemedText>
              </View>
            ) : null}
          </View>
        </View>
        <Button label={t('dose.iTookIt')} icon="check" loading={busy} onPress={onTake} />
        {/* Snooze and Skip share the row in two equal halves, lined up with I took it. */}
        <View style={styles.row}>
          <View style={styles.flex}>
            <Button
              label={t('notifications.snooze', { minutes: snoozeMinutes() })}
              variant="secondary"
              size="medium"
              disabled={busy}
              onPress={onSnooze}
            />
          </View>
          <View style={styles.flex}>
            <Button
              label={t('dose.skip')}
              variant="secondary"
              size="medium"
              disabled={busy}
              onPress={onSkip}
            />
          </View>
        </View>
        <FormError message={error} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  card: {
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.twoHalf,
  },
  peek: {
    position: 'absolute',
    left: Spacing.four,
    right: Spacing.four,
    bottom: -Spacing.two,
    height: 40,
    borderBottomLeftRadius: Radius.card,
    borderBottomRightRadius: Radius.card,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  more: {
    alignSelf: 'flex-start',
    marginTop: Spacing.half,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
