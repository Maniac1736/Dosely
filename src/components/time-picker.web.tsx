import { useState, type ReactNode } from 'react';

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
  const [pending, setPending] = useState<string | null>(null);

  const sheet =
    pending !== null ? (
      <BottomSheet visible onClose={() => setPending(null)} closeLabel="Cancel">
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
          label="Done"
          onPress={() => {
            onPick(pending);
            setPending(null);
          }}
        />
        <Button label="Cancel" variant="secondary" onPress={() => setPending(null)} />
      </BottomSheet>
    ) : null;

  return { open: setPending, sheet };
}
