import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { ThemedText } from './themed-text';

export { nextQuarterHour } from './time-picker-shared';

export type TimePicker = {
  open: (time: string) => void;
  sheet: ReactNode;
};

/** The web app: the browser's own time input, in a sheet with Done and Cancel. */
export function useTimePicker({
  title,
  onPick,
}: {
  title: string;
  onPick: (time: string) => void;
}): TimePicker {
  const { t } = useTranslation();
  const [pending, setPending] = useState<string | null>(null);

  const sheet =
    pending !== null ? (
      <BottomSheet visible onClose={() => setPending(null)} closeLabel={t('common.cancel')}>
        <ThemedText type="section" accessibilityRole="header">
          {title}
        </ThemedText>
        <input
          type="time"
          aria-label={title}
          value={pending}
          style={{ fontSize: 24, padding: 12 }}
          onChange={(event) => {
            if (event.currentTarget.value) setPending(event.currentTarget.value);
          }}
        />
        <Button
          label={t('common.done')}
          onPress={() => {
            onPick(pending);
            setPending(null);
          }}
        />
        <Button label={t('common.cancel')} variant="secondary" onPress={() => setPending(null)} />
      </BottomSheet>
    ) : null;

  return { open: setPending, sheet };
}
