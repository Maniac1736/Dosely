import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { formatDay, formatTime, withFoodLabel } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import { isoDateOf, loggedDoses, strengthLabel, takenNowDose, type LogIndex } from '@/data/schedule';
import { useSession } from '@/data/session';
import type { Medicine } from '@/data/types';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { FormError } from './form-error';
import { MedicineWarningBadge } from './health-warning';
import { Capsule } from './illustrations';
import { ThemedText } from './themed-text';

/** "A", "A and B", "A, B and C". */
function joinWords(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * One "only when needed" medicine as a compact row for Today's Anytime strip: its name,
 * when it was last taken, and "Took one now", which logs the current time (with Undo for
 * the latest one today). These are never due, so they never count as missed.
 */
export function WhenNeededRow({ medicine, logs, now }: { medicine: Medicine; logs: LogIndex; now: number }) {
  const theme = useTheme();
  const scale = useFontScale();
  const { members } = useSession();
  const { setDoseStatus } = useFamilyData();
  const [error, setError] = useState<string | null>(null);

  const today = isoDateOf(now);
  const taken = loggedDoses(medicine, logs).filter((d) => d.status === 'taken');
  const takenToday = taken.filter((d) => d.date === today);
  const lastBefore = [...taken].reverse().find((d) => d.date < today);
  const title = [medicine.name, strengthLabel(medicine)].filter(Boolean).join(' ');
  const food = withFoodLabel(medicine.withFood);
  const how = `When needed${food === 'Any time' ? '' : `, ${food.toLowerCase()}`}`;
  const todayLine =
    takenToday.length > 0
      ? `✓ Taken today at ${joinWords(takenToday.map((d) => formatTime(d.scheduledAt)))}`
      : lastBefore
        ? `Last taken ${formatDay(lastBefore.date)} at ${formatTime(lastBefore.scheduledAt)}`
        : 'Not taken today';
  const latest = takenToday[takenToday.length - 1];
  const circle = 40 * Math.min(scale, 1.15);

  const run = (action: Promise<void>) => {
    setError(null);
    action.catch((e) => setError(dataErrorMessage(e)));
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={[styles.circle, { width: circle, height: circle, backgroundColor: theme.onTile }]}>
          <Capsule size={circle * 0.52} color={theme.primary} light={theme.surface} outline={theme.text} />
        </View>
        <View style={styles.grow}>
          <ThemedText type="item">{title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {how}
          </ThemedText>
          <ThemedText type="smallBold" themeColor={takenToday.length > 0 ? 'successText' : 'textSecondary'}>
            {todayLine}
          </ThemedText>
          {medicine.notes ? (
            <ThemedText type="small" themeColor="textSecondary">
              {medicine.notes}
            </ThemedText>
          ) : null}
          <MedicineWarningBadge matches={medicineWarnings(medicine, members)} />
        </View>
      </View>
      <View style={styles.buttons}>
        <Button
          label="Took one now"
          icon="check"
          variant="secondary"
          size="compact"
          accessibilityLabel={`I took ${medicine.name} now`}
          accessibilityHint="Saves the current time"
          onPress={() => run(setDoseStatus(takenNowDose(medicine, logs, now), 'taken'))}
        />
        {latest ? (
          <Button
            label="Undo"
            variant="text"
            size="compact"
            accessibilityLabel={`Undo ${medicine.name} at ${formatTime(latest.scheduledAt)}`}
            onPress={() => run(setDoseStatus(latest, 'pending'))}
          />
        ) : null}
      </View>
      <FormError message={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.twoHalf,
  },
  circle: {
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: {
    flex: 1,
    gap: Spacing.half,
  },
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
