import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormError } from '@/components/form-error';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Spacing } from '@/constants/theme';
import { dataErrorMessage } from '@/data/firebase-errors';
import {
  INTERVAL_CHOICES,
  MAX_GOAL,
  MAX_INTERVAL,
  MIN_GOAL,
  MIN_INTERVAL,
  checkWater,
  crossesMidnight,
  fromMinutes,
  intervalLabel,
  litres,
  toMinutes,
  waterPreview,
  waterTimeLabel,
  type WaterSettings,
} from '@/data/water';
import { useWater } from '@/data/water-data';
import { useTheme } from '@/hooks/use-theme';
import { askForNotifications, notificationsAllowed, notificationsSupported } from '@/lib/notifications';

/** From and To move in steps of this many minutes. */
const TIME_STEP = 15;

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * The optional water reminder: on or off, From and To (the window may run past midnight),
 * how often, and a daily goal in glasses, with a line saying what you'll get. Save turns
 * the reminders on (asking for notifications first); turning them off asks first and
 * takes effect straight away.
 */
export default function WaterScreen() {
  const theme = useTheme();
  const toast = useToast();
  const water = useWater();
  const [draft, setDraft] = useState<WaterSettings | null>(null);
  const settings = draft ?? water.settings;
  const [customText, setCustomText] = useState<string | null>(null);
  const [confirmingOff, setConfirmingOff] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);

  // If reminders are on but the phone blocks Dosely's notifications, say so.
  useEffect(() => {
    if (!water.settings.enabled || !notificationsSupported) return;
    let cancelled = false;
    notificationsAllowed()
      .then((allowed) => {
        if (!cancelled) setBlocked(!allowed);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [water.settings.enabled]);

  const change = (fields: Partial<WaterSettings>) => {
    setError(null);
    setDraft({ ...settings, ...fields });
  };

  const custom = customText !== null || !INTERVAL_CHOICES.some((c) => c === settings.intervalMin);

  const toggle = (on: boolean) => {
    // Turning off what is saved as on asks first, then saves straight away.
    if (!on && water.settings.enabled) setConfirmingOff(true);
    else change({ enabled: on });
  };

  const turnOff = async () => {
    setError(null);
    setSaving(true);
    try {
      await water.saveSettings({ ...water.settings, enabled: false });
      setDraft((d) => (d ? { ...d, enabled: false } : d));
      setConfirmingOff(false);
      toast('Water reminders off');
    } catch (e) {
      setError(dataErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    const problem = settings.enabled ? checkWater(settings) : null;
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const allowed = settings.enabled ? await askForNotifications() : true;
      await water.saveSettings(settings);
      setDraft(null);
      if (!allowed && notificationsSupported) {
        setBlocked(true);
        setSaving(false);
        return;
      }
      toast(settings.enabled ? 'Water reminder on' : 'Saved');
      close();
    } catch (e) {
      setError(dataErrorMessage(e));
      setSaving(false);
    }
  };

  const stepTime = (field: 'from' | 'to', by: -1 | 1) =>
    change({ [field]: fromMinutes(toMinutes(settings[field]) + by * TIME_STEP) });

  return (
    <Screen
      title="Water reminder"
      subtitle="A gentle nudge to drink through the day. Only you can see this."
      back={{ label: 'Back', onPress: close }}
      footer={
        <>
          <FormError message={error} />
          <Button label="Save" loading={saving} disabled={!water.loaded} onPress={save} />
        </>
      }>
      <Card style={styles.switchRow}>
        <Icon name="water" size={26} color={theme.water} />
        <View style={styles.flex}>
          <ThemedText type="item">Remind me to drink water</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {settings.enabled ? 'On' : 'Off'}
          </ThemedText>
        </View>
        <Switch
          value={settings.enabled}
          onValueChange={toggle}
          accessibilityLabel="Remind me to drink water"
          trackColor={{ false: theme.borderStrong, true: theme.primary }}
          thumbColor={theme.surface}
          ios_backgroundColor={theme.borderStrong}
        />
      </Card>

      {!notificationsSupported ? (
        <ThemedText themeColor="textSecondary">
          Reminders need the Dosely app on a phone. You can still count your glasses here.
        </ThemedText>
      ) : null}

      {blocked ? (
        <Card tone="warning" style={styles.blocked}>
          <ThemedText type="defaultBold">Notifications are off for Dosely</ThemedText>
          <ThemedText>
            Your settings are saved, but you won&apos;t get reminders until you allow
            notifications in your phone&apos;s settings.
          </ThemedText>
          <Button
            label="Open settings"
            variant="secondary"
            onPress={() => Linking.openSettings().catch(() => {})}
          />
        </Card>
      ) : null}

      {settings.enabled ? (
        <>
          <Card style={styles.group}>
            <Stepper
              label="From"
              valueText={waterTimeLabel(settings.from)}
              onStep={(by) => stepTime('from', by)}
            />
            <Stepper
              label="To"
              valueText={waterTimeLabel(settings.to)}
              describe={crossesMidnight(settings) ? 'The next day' : undefined}
              onStep={(by) => stepTime('to', by)}
            />
          </Card>

          <Card style={styles.group}>
            <View
              style={styles.field}
              accessibilityRole="radiogroup"
              accessibilityLabel="Remind me every">
              <ThemedText type="defaultBold">Remind me every</ThemedText>
              <View style={styles.chips}>
                {INTERVAL_CHOICES.map((minutes) => (
                  <Chip
                    key={minutes}
                    label={intervalLabel(minutes)}
                    selected={!custom && settings.intervalMin === minutes}
                    accessibilityRole="radio"
                    onPress={() => {
                      setCustomText(null);
                      change({ intervalMin: minutes });
                    }}
                  />
                ))}
                <Chip
                  label="Custom"
                  selected={custom}
                  accessibilityRole="radio"
                  onPress={() => setCustomText(String(settings.intervalMin))}
                />
              </View>
            </View>
            {custom ? (
              <TextField
                label="Minutes between reminders"
                hint={`${MIN_INTERVAL} to ${MAX_INTERVAL} minutes`}
                value={customText ?? String(settings.intervalMin)}
                keyboardType="number-pad"
                maxLength={3}
                onChangeText={(text) => {
                  const digits = text.replace(/[^0-9]/g, '');
                  setCustomText(digits);
                  if (digits) change({ intervalMin: Number(digits) });
                }}
              />
            ) : null}
          </Card>

          <Card style={styles.group}>
            <Stepper
              label="Daily goal"
              valueText={`${settings.goalGlasses} ${settings.goalGlasses === 1 ? 'glass' : 'glasses'}`}
              describe={`${litres(settings.goalGlasses)} (1 glass is 250 ml)`}
              canDecrease={settings.goalGlasses > MIN_GOAL}
              canIncrease={settings.goalGlasses < MAX_GOAL}
              onStep={(by) => change({ goalGlasses: settings.goalGlasses + by })}
            />
          </Card>

          <Card tone="soft" style={styles.preview}>
            <ThemedText type="defaultBold" accessibilityLiveRegion="polite">
              {checkWater(settings) ?? waterPreview(settings)}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              No more reminders once you reach your goal for the day. They stay quiet while Do
              Not Disturb is on.
            </ThemedText>
          </Card>
        </>
      ) : null}

      {confirmingOff ? (
        <ConfirmDialog
          question="Turn off water reminders?"
          detail="You won't get reminders to drink water any more. The glasses you've counted are kept."
          confirmLabel="Turn off"
          tone="danger"
          loading={saving}
          error={error}
          onConfirm={turnOff}
          onCancel={() => setConfirmingOff(false)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
  },
  flex: {
    flex: 1,
    gap: Spacing.half,
  },
  blocked: {
    gap: Spacing.two,
  },
  group: {
    gap: Spacing.four,
  },
  field: {
    gap: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  preview: {
    gap: Spacing.one,
  },
});
