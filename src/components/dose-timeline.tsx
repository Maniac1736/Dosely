import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { periodTitle, timeOfDay, type TimeOfDay } from '@/data/format';
import type { Dose } from '@/data/types';

import { FormError } from './form-error';
import { ThemedText } from './themed-text';
import { TimelineItem } from './timeline-item';

type Group = TimeOfDay | 'AnyTime';

const groupTitle = (group: Group) => (group === 'AnyTime' ? 'Any time today' : periodTitle(group));

const GROUP_ORDER: Group[] = ['Morning', 'Afternoon', 'Night', 'AnyTime'];

type DoseTimelineProps = {
  doses: Dose[];
  /** Personal lines are only shown on Today. */
  lines?: ReadonlyMap<string, string>;
  now: number;
  /** The grace period of the person these doses belong to. */
  graceMinutes: number;
  /** Shown when there are no doses. */
  emptyText?: string;
  /**
   * One heading over all the doses instead of a heading per part of the day, e.g. "This
   * morning" for the tile chosen on Today. It shows even when there are no doses.
   */
  heading?: string;
};

/**
 * A day's doses, earliest first, under "This morning", "This afternoon", "Tonight" and
 * "Any time today" (or under one `heading`). Actions appear only on doses the current user
 * owns; everyone else's doses are view-only.
 */
export function DoseTimeline({
  doses,
  lines,
  now,
  graceMinutes,
  emptyText = 'No doses today.',
  heading,
}: DoseTimelineProps) {
  const me = useCurrentUser();
  const { setDoseStatus } = useFamilyData();
  const [error, setError] = useState<string | null>(null);

  const sorted = [...doses].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const groupOf = (dose: Dose): Group => (dose.medicine.anyTime ? 'AnyTime' : timeOfDay(dose.scheduledAt));

  const items = (list: Dose[]) => (
    <View>
      {list.map((dose) => (
        <TimelineItem
          key={dose.id}
          dose={dose}
          line={lines?.get(dose.id)}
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
  );

  if (heading !== undefined) {
    return (
      <View style={styles.group}>
        <ThemedText type="section" accessibilityRole="header">
          {heading}
        </ThemedText>
        <FormError message={error} />
        {sorted.length === 0 ? <ThemedText themeColor="textSecondary">{emptyText}</ThemedText> : items(sorted)}
      </View>
    );
  }

  if (doses.length === 0) {
    return <ThemedText themeColor="textSecondary">{emptyText}</ThemedText>;
  }

  return (
    <View style={styles.root}>
      <FormError message={error} />
      {GROUP_ORDER.map((group) => {
        const inGroup = sorted.filter((d) => groupOf(d) === group);
        if (inGroup.length === 0) return null;
        return (
          <View key={group} style={styles.group}>
            <ThemedText type="section" accessibilityRole="header">
              {groupTitle(group)}
            </ThemedText>
            {items(inGroup)}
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
