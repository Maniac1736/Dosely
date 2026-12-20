import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { timeOfDay, type TimeOfDay } from '@/data/format';
import type { Dose } from '@/data/types';

import { FormError } from './form-error';
import { ThemedText } from './themed-text';
import { TimelineItem } from './timeline-item';

type Group = TimeOfDay | 'AnyTime';

const GROUP_TITLE: Record<Group, string> = {
  Morning: 'This morning',
  Afternoon: 'This afternoon',
  Night: 'Tonight',
  AnyTime: 'Any time today',
};

const GROUP_ORDER: Group[] = ['Morning', 'Afternoon', 'Night', 'AnyTime'];

type DoseTimelineProps = {
  doses: Dose[];
  now: number;
  /** The grace period of the person these doses belong to. */
  graceMinutes: number;
  /** Shown when there are no doses. */
  emptyText?: string;
};

/**
 * A day's doses, earliest first, under "This morning", "This afternoon", "Tonight" and
 * "Any time today". Actions appear only on doses the current user owns; everyone else's
 * doses are view-only.
 */
export function DoseTimeline({ doses, now, graceMinutes, emptyText = 'No doses today.' }: DoseTimelineProps) {
  const me = useCurrentUser();
  const { setDoseStatus } = useFamilyData();
  const [error, setError] = useState<string | null>(null);

  if (doses.length === 0) {
    return <ThemedText themeColor="textSecondary">{emptyText}</ThemedText>;
  }

  const sorted = [...doses].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const groupOf = (dose: Dose): Group => (dose.medicine.anyTime ? 'AnyTime' : timeOfDay(dose.scheduledAt));

  return (
    <View style={styles.root}>
      <FormError message={error} />
      {GROUP_ORDER.map((group) => {
        const inGroup = sorted.filter((d) => groupOf(d) === group);
        if (inGroup.length === 0) return null;
        return (
          <View key={group} style={styles.group}>
            <ThemedText type="section" accessibilityRole="header">
              {GROUP_TITLE[group]}
            </ThemedText>
            <View>
              {inGroup.map((dose) => (
                <TimelineItem
                  key={dose.id}
                  dose={dose}
                  now={now}
                  graceMinutes={graceMinutes}
                  canEdit={dose.medicine.ownerUid === me.uid}
                  onChangeStatus={(status, skip) => {
                    setError(null);
                    // The screen updates straight away; the change syncs in the background.
                    setDoseStatus(dose, status, skip).catch((e) => setError(dataErrorMessage(e)));
                  }}
                />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Spacing.four,
  },
  group: {
    gap: Spacing.two,
  },
});
