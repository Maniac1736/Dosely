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
import { Card } from './card';
import { FormError } from './form-error';
import { MedicineWarningBadge } from './health-warning';
import { Capsule } from './illustrations';
import { ThemedText } from './themed-text';

/** "A", "A and B", "A, B and C". */
function joinWords(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

type WhenNeededProps = {
  /** The current user's "only when needed" medicines whose course includes today. */
  medicines: Medicine[];
  logs: LogIndex;
  now: number;
};

/**
 * "When needed": medicines with no set times, each with "Took one now", which logs the
 * current time. They are never due, so they never count as missed or in the day's progress.
 */
export function WhenNeeded({ medicines, logs, now }: WhenNeededProps) {
  if (medicines.length === 0) return null;
  return (
    <View style={styles.section}>
      <ThemedText type="section" accessibilityRole="header">
        When needed
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        No set times. Tap “Took one now” each time you take one.
      </ThemedText>
      <View style={styles.list}>
        {medicines.map((medicine) => (
          <WhenNeededCard key={medicine.id} medicine={medicine} logs={logs} now={now} />
        ))}
      </View>
    </View>
  );
}

function WhenNeededCard({ medicine, logs, now }: { medicine: Medicine; logs: LogIndex; now: number }) {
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
  const todayLine =
    takenToday.length === 0
      ? 'Not taken today'
      : `Taken today at ${joinWords(takenToday.map((d) => formatTime(d.scheduledAt)))}`;
  const lastLine =
    takenToday.length === 0 && lastBefore
      ? `Last taken ${formatDay(lastBefore.date)} at ${formatTime(lastBefore.scheduledAt)}`
      : null;
  const latest = takenToday[takenToday.length - 1];
  const circle = 44 * Math.min(scale, 1.15);

  const run = (action: Promise<void>) => {
    setError(null);
    action.catch((e) => setError(dataErrorMessage(e)));
  };

  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <View style={[styles.circle, { width: circle, height: circle, backgroundColor: theme.onTile }]}>
          <Capsule size={circle * 0.52} color={theme.primary} light={theme.surface} outline={theme.text} />
        </View>
        <View style={styles.grow}>
          <ThemedText type="item">{title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Only when needed{food === 'Any time' ? '' : `, ${food.toLowerCase()}`}
          </ThemedText>
          <ThemedText type="smallBold" themeColor={takenToday.length > 0 ? 'successText' : 'textSecondary'}>
            {takenToday.length > 0 ? `✓ ${todayLine}` : todayLine}
          </ThemedText>
          {lastLine ? (
            <ThemedText type="small" themeColor="textSecondary">
              {lastLine}
            </ThemedText>
          ) : null}
          {medicine.notes ? (
            <ThemedText type="small" themeColor="textSecondary">
              {medicine.notes}
            </ThemedText>
          ) : null}
          <MedicineWarningBadge matches={medicineWarnings(medicine, members)} />
        </View>
      </View>
      <View style={styles.buttons}>
        <View style={styles.grow}>
          <Button
            label="Took one now"
            icon="check"
            variant="secondary"
            accessibilityLabel={`I took ${medicine.name} now`}
            accessibilityHint="Saves the current time"
            onPress={() => run(setDoseStatus(takenNowDose(medicine, logs, now), 'taken'))}
          />
        </View>
        {latest ? (
          <Button
            label="Undo"
            variant="text"
            accessibilityLabel={`Undo ${medicine.name} at ${formatTime(latest.scheduledAt)}`}
            onPress={() => run(setDoseStatus(latest, 'pending'))}
          />
        ) : null}
      </View>
      <FormError message={error} />
    </Card>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  list: {
    gap: Spacing.two,
  },
  card: {
    gap: Spacing.twoHalf,
  },
  top: {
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
