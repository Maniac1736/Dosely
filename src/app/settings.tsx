import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChoiceButtons } from '@/components/choice-buttons';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FamilySettings } from '@/components/family-settings';
import { FormError } from '@/components/form-error';
import { Icon, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing, type TextSize } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { GRACE_OPTIONS, isGraceMinutes, type GraceMinutes } from '@/data/dose-status';
import { dataErrorMessage } from '@/data/firebase-errors';
import { usePreferences, type ThemeMode } from '@/data/preferences';
import { saveGraceMinutes } from '@/data/profile-actions';
import { useSession } from '@/data/session';
import { PARTS_OF_DAY } from '@/data/time-of-day';
import { useTheme } from '@/hooks/use-theme';
import {
  setTimeOfDayPreview,
  useTimeOfDayPreview,
  type TimeOfDayPreview,
} from '@/hooks/use-time-of-day';

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const TEXT_SIZE_OPTIONS: { value: TextSize; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'large', label: 'Large' },
  { value: 'extraLarge', label: 'Extra large' },
];

const PREVIEW_OPTIONS: { value: TimeOfDayPreview; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  ...PARTS_OF_DAY.map((part) => ({ value: part, label: part })),
];

const GRACE_CHOICES = GRACE_OPTIONS.map((minutes) => ({
  value: String(minutes),
  label: `${minutes} min`,
}));

/**
 * Family (switch or leave), theme and text size (this device), grace period (my account),
 * a time-of-day preview (dev builds only), intro and log out.
 */
export default function SettingsScreen() {
  const me = useCurrentUser();
  const { signOut } = useSession();
  const preferences = usePreferences();

  // Shown straight away while the save is on its way; undone if it fails.
  const [pendingGrace, setPendingGrace] = useState<GraceMinutes | null>(null);
  const [graceError, setGraceError] = useState<string | null>(null);
  const grace = pendingGrace ?? me.graceMinutes;

  const openingIntro = useRef(false);

  const [confirmingLogOut, setConfirmingLogOut] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logOutError, setLogOutError] = useState<string | null>(null);

  // The intro route only exists while "seen" is false, so open it once that has applied.
  // Finishing it sets "seen" again, which removes the route and comes back here.
  useEffect(() => {
    if (openingIntro.current && !preferences.introSeen) {
      openingIntro.current = false;
      router.push('/intro');
    }
  }, [preferences.introSeen]);

  const changeGrace = async (value: string) => {
    const minutes = Number(value);
    if (!isGraceMinutes(minutes) || minutes === grace) return;
    setGraceError(null);
    setPendingGrace(minutes);
    try {
      await saveGraceMinutes(me.uid, minutes);
    } catch (e) {
      setGraceError(dataErrorMessage(e));
    } finally {
      setPendingGrace(null);
    }
  };

  const showIntro = () => {
    // Already unseen (e.g. logged in before the intro existed): the route is there now.
    if (!preferences.introSeen) {
      router.push('/intro');
      return;
    }
    openingIntro.current = true;
    preferences.setIntroSeen(false);
  };

  const logOut = async () => {
    setLogOutError(null);
    setLoggingOut(true);
    try {
      // The root layout then shows the Log in screen.
      await signOut();
    } catch (e) {
      setLogOutError(dataErrorMessage(e));
      setLoggingOut(false);
    }
  };

  const version = Constants.expoConfig?.version;

  return (
    <Screen title="Settings" back={{ label: 'Profile', fallbackHref: '/profile' }}>
      <Section icon="family" title="Family">
        <FamilySettings />
      </Section>

      <Section icon="palette" title="Theme">
        <ChoiceButtons
          label="Colours"
          options={THEME_OPTIONS}
          value={preferences.themeMode}
          onChange={preferences.setThemeMode}
        />
        <ThemedText type="small" themeColor="textSecondary">
          System follows your phone&apos;s light or dark setting. Saved on this device.
        </ThemedText>
      </Section>

      <Section icon="textSize" title="Text size">
        <ChoiceButtons
          label="Size of all text"
          options={TEXT_SIZE_OPTIONS}
          value={preferences.textSize}
          onChange={preferences.setTextSize}
        />
        <ThemedText>This is how text will look across Dosely.</ThemedText>
      </Section>

      <Section icon="timer" title="Missed-dose grace period">
        <ChoiceButtons
          label="Wait before marking a dose missed"
          options={GRACE_CHOICES}
          value={String(grace)}
          onChange={changeGrace}
        />
        <ThemedText type="small" themeColor="textSecondary">
          A dose not taken this long after its time turns red for you and your family.
        </ThemedText>
        <FormError message={graceError} />
      </Section>

      {__DEV__ ? <TimeOfDayPreviewSection /> : null}

      <Section icon="bell" title="Intro">
        <Button
          label="Show intro again"
          variant="secondary"
          accessibilityHint="Replays the four welcome screens"
          onPress={showIntro}
        />
      </Section>

      <Section icon="profile" title="Account">
        <ThemedText themeColor="textSecondary">Logged in as {me.email}</ThemedText>
        {confirmingLogOut ? (
          <ConfirmDialog
            question="Log out of Dosely on this device?"
            confirmLabel="Yes, log out"
            tone="danger"
            loading={loggingOut}
            error={logOutError}
            onConfirm={logOut}
            onCancel={() => setConfirmingLogOut(false)}
          />
        ) : (
          <Button label="Log out" variant="danger" onPress={() => setConfirmingLogOut(true)} />
        )}
        <FormError message={logOutError} />
      </Section>

      <ThemedText type="small" themeColor="textSecondary" style={styles.version}>
        {version ? `Dosely version ${version}` : 'Dosely'}
      </ThemedText>
    </Screen>
  );
}

/**
 * Dev builds only: show the header art, greeting and current tile for another part of the
 * day, to check all four without waiting. Auto uses the real time.
 */
function TimeOfDayPreviewSection() {
  const preview = useTimeOfDayPreview();

  return (
    <Section icon="afternoon" title="Preview time of day (dev)">
      <ChoiceButtons
        label="Show the app as if it were"
        options={PREVIEW_OPTIONS}
        value={preview}
        onChange={setTimeOfDayPreview}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Changes the header, greeting and highlighted tile. Only in development builds, and
        back to Auto when the app reloads.
      </ThemedText>
    </Section>
  );
}

/** A card section: an icon in a marigold circle and a heading. */
function Section({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  const theme = useTheme();

  return (
    <Card style={styles.card}>
      <View style={styles.sectionTitle}>
        <View style={[styles.iconCircle, { backgroundColor: theme.tintSoft }]}>
          <Icon name={icon} size={20} color={theme.onTintSoft} />
        </View>
        <ThemedText type="section" accessibilityRole="header" style={styles.flex}>
          {title}
        </ThemedText>
      </View>
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.gutter,
    gap: Spacing.three,
  },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  version: {
    textAlign: 'center',
    paddingVertical: Spacing.two,
  },
});
