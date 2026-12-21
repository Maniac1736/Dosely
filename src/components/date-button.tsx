import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState, type PropsWithChildren } from 'react';
import { Platform, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';

import { toLocalIsoDate } from '@/data/format';
import { currentLocale } from '@/i18n';
import { useResolvedScheme } from '@/hooks/use-theme';

import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import type { DateFieldProps } from './date-field';

export function DateButton({
  label,
  value,
  minimum,
  onChange,
  children,
}: PropsWithChildren<DateFieldProps>) {
  const { t } = useTranslation();
  const scheme = useResolvedScheme();
  const [pending, setPending] = useState<Date | null>(null);
  // A date-only ISO string parses as UTC. Keep the selected calendar day local.
  const minimumDate = minimum ? new Date(`${minimum}T00:00:00`) : undefined;
  const open = () => {
    const selected = minimum && value < minimum ? minimum : value;
    const date = new Date(`${selected}T12:00:00`);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        mode: 'date',
        value: date,
        minimumDate,
        onValueChange: (_, picked) => onChange(toLocalIsoDate(picked)),
      });
    } else {
      setPending(date);
    }
  };

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={open}>
        {children}
      </Pressable>
      {pending && (
        <BottomSheet visible onClose={() => setPending(null)}>
          <DateTimePicker
            mode="date"
            display="spinner"
            themeVariant={scheme}
            locale={currentLocale()}
            value={pending}
            minimumDate={minimumDate}
            onValueChange={(_, picked) => setPending(picked)}
          />
          <Button
            label={t('common.done')}
            onPress={() => {
              onChange(toLocalIsoDate(pending));
              setPending(null);
            }}
          />
          <Button label={t('common.cancel')} variant="secondary" onPress={() => setPending(null)} />
        </BottomSheet>
      )}
    </>
  );
}
