import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormError } from '@/components/form-error';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import { useTimePicker } from '@/components/time-picker';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Spacing } from '@/constants/theme';
import { dataErrorMessage } from '@/data/firebase-errors';
import { setUpWaterReminders, type ReminderSetup } from '@/data/water-sync';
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
  waterSummary,
  waterTimeLabel,
  type WaterSettings,
} from '@/data/water';
import { useWater } from '@/data/water-data';
import { useTheme } from '@/hooks/use-theme';
import { notificationsAllowed, notificationsSupported } from '@/lib/notifications';

/** From and To move in steps of this many minutes. */
const TIME_STEP = 15;

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * The optional water reminder: on or off, From and To (the window may run past midnight),
 * how often, and a daily goal in glasses, with a line saying what you'll get.
 *
 * Save always writes the settings to Firestore first. Only then are the reminders set up
 * (permission, then local notifications), and a problem there never undoes the save: on
 * the web it just says reminders work in the phone app, and with notifications blocked it
 * says how to turn them on. Turning reminders off asks first and takes effect straight away.
 */
export default function WaterScreen() {
  const { t } = useTranslation();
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
  // Set when the settings were saved but the reminders could not be set up.
  const [reminderProblem, setReminderProblem] = useState<string | null>(null);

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
    const off = { ...water.settings, enabled: false };
    try {
      await water.saveSettings(off);
    } catch (e) {
      setError(t('waterScreen.saveFailed', { error: dataErrorMessage(e) }));
      setSaving(false);
      return;
    }
    setDraft((d) => (d ? { ...d, enabled: false } : d));
    setConfirmingOff(false);
    setBlocked(false);
    setReminderProblem(null);
    setSaving(false);
    toast(t('waterScreen.off'));
    // Cancels the reminders; never throws.
    void setUpWaterReminders(off, {});
  };

  const save = async () => {
    const problem = settings.enabled ? checkWater(t, settings) : null;
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setReminderProblem(null);
    setSaving(true);

    // 1. Save to Firestore first: the settings are kept whatever happens next.
    try {
      await water.saveSettings(settings);
    } catch (e) {
      setError(t('waterScreen.saveFailed', { error: dataErrorMessage(e) }));
      setSaving(false);
      return;
    }
    setDraft(null);

    if (!settings.enabled) {
      setSaving(false);
      toast(t('waterScreen.off'));
      void setUpWaterReminders(settings, {});
      close();
      return;
    }

    // 2. Then the reminders, which never throw (see setUpWaterReminders).
    const setup: ReminderSetup = await setUpWaterReminders(settings, { [water.day]: water.glasses });
    setSaving(false);
    const saved = t('waterScreen.on', { summary: waterSummary(t, settings) });
    if (setup.status === 'scheduled') {
      setBlocked(false);
      toast(saved);
      close();
    } else if (setup.status === 'unsupported') {
      toast(t('waterScreen.onUnsupported', { saved }));
      close();
    } else if (setup.status === 'denied') {
      // Saved; stay here so the note and Open settings can be seen.
      setBlocked(true);
      toast(saved);
    } else {
      setReminderProblem(
        t('waterScreen.setupFailed', { message: setup.message })
      );
      toast(saved);
    }
  };

  const stepTime = (field: 'from' | 'to', by: -1 | 1) =>
    change({ [field]: fromMinutes(toMinutes(settings[field]) + by * TIME_STEP) });
  // Tapping From or To opens the phone's clock, for a time far from the current one.
  const fromPicker = useTimePicker({
    title: t('waterScreen.remindFrom'),
    onPick: (from) => change({ from }),
  });
  const toPicker = useTimePicker({
    title: t('waterScreen.remindUntil'),
    onPick: (to) => change({ to }),
  });

  return (
    <Screen
      title={t('waterScreen.title')}
      subtitle={t('waterScreen.subtitle')}
      back={{ label: t('common.back'), onPress: close }}
      footer={
        <>
          <FormError message={error} />
          <Button label={t('common.save')} loading={saving} disabled={!water.loaded} onPress={save} />
        </>
      }>
      <Card style={styles.switchRow}>
        <Icon name="water" size={26} color={theme.water} />
        <View style={styles.flex}>
          <ThemedText type="item">{t('waterScreen.remindMe')}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {settings.enabled ? t('waterScreen.stateOn') : t('waterScreen.stateOff')}
          </ThemedText>
        </View>
        <Switch
          value={settings.enabled}
          onValueChange={toggle}
          accessibilityLabel={t('waterScreen.remindMe')}
          trackColor={{ false: theme.borderStrong, true: theme.primary }}
          thumbColor={theme.surface}
          ios_backgroundColor={theme.borderStrong}
        />
      </Card>

      {!notificationsSupported ? (
        <ThemedText themeColor="textSecondary">{t('waterScreen.phoneOnly')}</ThemedText>
      ) : null}

      {blocked ? (
        <Card tone="warning" style={styles.blocked}>
          <ThemedText type="defaultBold">
            {t('waterScreen.blocked')}
          </ThemedText>
          <ThemedText>{t('waterScreen.saved')}</ThemedText>
          <Button
            label={t('waterScreen.openSettings')}
            variant="secondary"
            onPress={() => Linking.openSettings().catch(() => {})}
          />
        </Card>
      ) : null}

      {reminderProblem ? (
        <Card tone="warning" style={styles.blocked}>
          <ThemedText>{reminderProblem}</ThemedText>
        </Card>
      ) : null}

      {settings.enabled ? (
        <>
          <Card style={styles.group}>
            <Stepper
              label={t('waterScreen.from')}
              valueText={waterTimeLabel(t, settings.from)}
              onStep={(by) => stepTime('from', by)}
              onValuePress={() => fromPicker.open(settings.from)}
              valueHint={t('medicineSteps.addAnotherTimeHint')}
            />
            <Stepper
              label={t('waterScreen.to')}
              valueText={waterTimeLabel(t, settings.to)}
              describe={crossesMidnight(settings) ? t('waterScreen.nextDay') : undefined}
              onStep={(by) => stepTime('to', by)}
              onValuePress={() => toPicker.open(settings.to)}
              valueHint={t('medicineSteps.addAnotherTimeHint')}
            />
            {fromPicker.sheet}
            {toPicker.sheet}
          </Card>

          <Card style={styles.group}>
            <View
              style={styles.field}
              accessibilityRole="radiogroup"
              accessibilityLabel={t('waterScreen.every')}>
              <ThemedText type="defaultBold">{t('waterScreen.every')}</ThemedText>
              <View style={styles.chips}>
                {INTERVAL_CHOICES.map((minutes) => (
                  <Chip
                    key={minutes}
                    label={intervalLabel(t, minutes)}
                    selected={!custom && settings.intervalMin === minutes}
                    accessibilityRole="radio"
                    onPress={() => {
                      setCustomText(null);
                      change({ intervalMin: minutes });
                    }}
                  />
                ))}
                <Chip
                  label={t('medicineSteps.how.custom.title')}
                  selected={custom}
                  accessibilityRole="radio"
                  onPress={() => setCustomText(String(settings.intervalMin))}
                />
              </View>
            </View>
            {custom ? (
              <TextField
                label={t('waterScreen.minutesBetween')}
                hint={t('waterScreen.minutesRange', { min: MIN_INTERVAL, max: MAX_INTERVAL })}
                value={customText ?? String(settings.intervalMin)}
                keyboardType="number-pad"
                returnKeyType="done"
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
              label={t('waterScreen.goal')}
              valueText={t('waterScreen.glasses', { count: settings.goalGlasses })}
              describe={t('waterScreen.goalDescribe', { amount: litres(t, settings.goalGlasses) })}
              canDecrease={settings.goalGlasses > MIN_GOAL}
              canIncrease={settings.goalGlasses < MAX_GOAL}
              onStep={(by) => change({ goalGlasses: settings.goalGlasses + by })}
            />
          </Card>

          <Card tone="soft" style={styles.preview}>
            <ThemedText type="defaultBold" accessibilityLiveRegion="polite">
              {checkWater(t, settings) ?? waterPreview(t, settings)}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('waterScreen.quietNote')}
            </ThemedText>
          </Card>
        </>
      ) : null}

      {confirmingOff ? (
        <ConfirmDialog
          question={t('waterScreen.offQuestion')}
          detail={t('waterScreen.offDetail')}
          confirmLabel={t('waterScreen.turnOff')}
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
