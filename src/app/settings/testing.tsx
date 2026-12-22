import { Redirect } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { ChoiceButtons } from '@/components/choice-buttons';
import { FormError } from '@/components/form-error';
import { Screen } from '@/components/screen';
import { SettingsSection } from '@/components/settings-parts';
import { ThemedText } from '@/components/themed-text';
import { useDoseReminders } from '@/data/dose-reminder-data';
import { sendTestReminder } from '@/data/dose-reminders';
import { PARTS_OF_DAY } from '@/data/time-of-day';
import { useWater } from '@/data/water-data';
import { sendTestWaterReminder } from '@/data/water-sync';
import {
  setTimeOfDayPreview,
  useTimeOfDayPreview,
  type TimeOfDayPreview,
} from '@/hooks/use-time-of-day';

const PREVIEW_OPTIONS: { value: TimeOfDayPreview; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  ...PARTS_OF_DAY.map((part) => ({ value: part, label: part })),
];

/**
 * Development builds only: tools for checking the app while building it. A test dose
 * reminder, a test water reminder, and the app as if it were another part of the day.
 */
export default function TestingScreen() {
  if (!__DEV__) return <Redirect href="/settings" />;

  return (
    <Screen title="Testing" back={{ label: 'Settings', fallbackHref: '/settings' }}>
      <TestReminderSection />
      <TestWaterReminderSection />
      <TimeOfDayPreviewSection />
    </Screen>
  );
}

/** Schedules a reminder that looks like a dose reminder, in 10 seconds. */
function TestReminderSection() {
  const { refreshPermission } = useDoseReminders();
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setNote(null);
    setError(null);
    setSending(true);
    const result = await sendTestReminder();
    setSending(false);
    refreshPermission();
    if (result.status === 'sent') setNote('A test reminder will show in 10 seconds.');
    else if (result.status === 'denied') setError('Notifications are off for Dosely.');
    else if (result.status === 'failed') setError(`Couldn't send it. ${result.message}`);
    else setError('Reminders work in the phone app.');
  };

  return (
    <SettingsSection icon="bell" title="Test reminder">
      <Button
        label="Send a test reminder"
        variant="secondary"
        icon="bell"
        loading={sending}
        accessibilityHint="Shows a reminder in 10 seconds"
        onPress={send}
      />
      {note ? (
        <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
          {note}
        </ThemedText>
      ) : null}
      <FormError message={error} />
    </SettingsSection>
  );
}

/** A water reminder in 10 seconds; its "Drank a glass" adds a real glass. */
function TestWaterReminderSection() {
  const { settings } = useWater();
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setNote(null);
    setError(null);
    setSending(true);
    const result = await sendTestWaterReminder(settings);
    setSending(false);
    if (result.status === 'scheduled') setNote('A test water reminder will show in 10 seconds.');
    else if (result.status === 'denied') setError('Notifications are off for Dosely.');
    else if (result.status === 'failed') setError(`Couldn't send it. ${result.message}`);
    else setError('Reminders work in the phone app.');
  };

  return (
    <SettingsSection icon="water" title="Test water reminder">
      <Button
        label="Send a test water reminder"
        variant="secondary"
        icon="water"
        loading={sending}
        accessibilityHint="Shows a water reminder in 10 seconds"
        onPress={send}
      />
      {note ? (
        <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
          {note}
        </ThemedText>
      ) : null}
      <FormError message={error} />
    </SettingsSection>
  );
}

/** Shows the header art, greeting and current tile for another part of the day. */
function TimeOfDayPreviewSection() {
  const preview = useTimeOfDayPreview();

  return (
    <SettingsSection icon="afternoon" title="Preview time of day">
      <ChoiceButtons
        label="Show the app as if it were"
        options={PREVIEW_OPTIONS}
        value={preview}
        onChange={setTimeOfDayPreview}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Changes the header, greeting and highlighted tile. Back to Auto when the app reloads.
      </ThemedText>
    </SettingsSection>
  );
}
