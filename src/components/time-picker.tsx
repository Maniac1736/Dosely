import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { useTranslation } from 'react-i18next';

import { uses24HourClock } from '@/data/format';
import { useResolvedScheme } from '@/hooks/use-theme';
import { currentLocale } from '@/i18n';

import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { ThemedText } from './themed-text';

export { nextQuarterHour } from './time-picker-shared';

/** "HH:MM" → a Date today at that time, for the picker. */
function toDate(time: string): Date {
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date;
}

/** A picked Date → "HH:MM". */
function toTime(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export type TimePicker = {
  /** Opens the phone's own time picker at this time ("HH:MM"). */
  open: (time: string) => void;
  /** Render it once, anywhere: the sheet the picker shows in on iOS (nothing on Android). */
  sheet: ReactNode;
};

/**
 * The phone's own time picker, so a time is never typed: Android's clock dialog, or on
 * iOS the spinning wheels in a sheet with Done and Cancel. `onPick` gets "HH:MM".
 */
export function useTimePicker({
  title,
  onPick,
}: {
  /** Shown above the wheels on iOS, e.g. "Add a time". */
  title: string;
  onPick: (time: string) => void;
}): TimePicker {
  const { t } = useTranslation();
  const scheme = useResolvedScheme();
  const [pending, setPending] = useState<Date | null>(null);

  const open = (time: string) => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        mode: 'time',
        is24Hour: uses24HourClock(t),
        value: toDate(time),
        onValueChange: (_, picked) => onPick(toTime(picked)),
      });
    } else {
      setPending(toDate(time));
    }
  };

  const sheet = pending ? (
    <BottomSheet visible onClose={() => setPending(null)} closeLabel={t('common.cancel')}>
      <ThemedText type="section" accessibilityRole="header">
        {title}
      </ThemedText>
      <DateTimePicker
        mode="time"
        display="spinner"
        locale={currentLocale()}
        themeVariant={scheme}
        value={pending}
        onValueChange={(_, picked) => setPending(picked)}
      />
      <Button
        label={t('common.done')}
        onPress={() => {
          onPick(toTime(pending));
          setPending(null);
        }}
      />
      <Button label={t('common.cancel')} variant="secondary" onPress={() => setPending(null)} />
    </BottomSheet>
  ) : null;

  return { open, sheet };
}
