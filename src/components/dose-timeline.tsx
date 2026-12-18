import { useState } from 'react';
import { View } from 'react-native';

import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import type { Dose } from '@/data/types';

import { FormError } from './form-error';
import { ThemedText } from './themed-text';
import { TimelineItem } from './timeline-item';

type DoseTimelineProps = {
  doses: Dose[];
  now: number;
  /** The grace period of the person these doses belong to. */
  graceMinutes: number;
  /** Shown when there are no doses. */
  emptyText?: string;
};

/**
 * A day's doses as a vertical timeline, earliest first. Actions appear only on doses the
 * current user owns; everyone else's doses are view-only.
 */
export function DoseTimeline({ doses, now, graceMinutes, emptyText = 'No doses today.' }: DoseTimelineProps) {
  const me = useCurrentUser();
  const { setDoseStatus } = useFamilyData();
  const [error, setError] = useState<string | null>(null);

  if (doses.length === 0) {
    return <ThemedText themeColor="textSecondary">{emptyText}</ThemedText>;
  }

  const sorted = [...doses].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

  return (
    <View>
      <FormError message={error} />
      {sorted.map((dose, i) => {
        const next = sorted[i + 1];
        return (
          <TimelineItem
            key={dose.id}
            dose={dose}
            now={now}
            graceMinutes={graceMinutes}
            canEdit={dose.medicine.ownerUid === me.uid}
            first={i === 0}
            last={i === sorted.length - 1}
            nextIsLater={next !== undefined && new Date(next.scheduledAt).getTime() > now}
            onChangeStatus={(status, skip) => {
              setError(null);
              // The screen updates straight away; the change syncs in the background.
              setDoseStatus(dose, status, skip).catch((e) => setError(dataErrorMessage(e)));
            }}
          />
        );
      })}
    </View>
  );
}
