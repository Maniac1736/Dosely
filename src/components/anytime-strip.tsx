import { Fragment, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { unscheduledLine } from '@/data/medicine-messages';
import { isoDateOf, type LogIndex } from '@/data/schedule';
import type { Dose, Medicine } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

import { Card } from './card';
import { FormError } from './form-error';
import { ThemedText } from './themed-text';
import { TimelineItem } from './timeline-item';
import { WhenNeededRow } from './when-needed';

type AnytimeStripProps = {
  /** Today's doses of "any time of day" medicines (the current user's own). */
  doses: Dose[];
  lines: ReadonlyMap<string, string>;
  /** The current user's "only when needed" medicines that can be taken today. */
  whenNeeded: Medicine[];
  logs: LogIndex;
  now: number;
  graceMinutes: number;
};

/**
 * "Anytime", at the bottom of Today: medicines with no set time, which are not in the
 * Morning / Afternoon / Night tiles. Any-time doses (tap for I took it / Skip) come first,
 * then "only when needed" medicines with "Took one now". Nothing when there are none.
 */
export function AnytimeStrip({ doses, lines, whenNeeded, logs, now, graceMinutes }: AnytimeStripProps) {
  const theme = useTheme();
  const { setDoseStatus } = useFamilyData();
  const [error, setError] = useState<string | null>(null);

  if (doses.length === 0 && whenNeeded.length === 0) return null;

  const rows = [
    ...doses.map((dose) => (
      <TimelineItem
        key={dose.id}
        dose={dose}
        line={lines.get(dose.id)}
        now={now}
        graceMinutes={graceMinutes}
        canEdit
        onChangeStatus={(status, skip) => {
          setError(null);
          setDoseStatus(dose, status, skip).catch((e) => setError(dataErrorMessage(e)));
        }}
      />
    )),
    ...whenNeeded.map((medicine) => (
      <WhenNeededRow
        key={medicine.id}
        medicine={medicine}
        logs={logs}
        now={now}
        line={unscheduledLine(medicine, isoDateOf(now))}
      />
    )),
  ];

  return (
    <View style={styles.section}>
      <ThemedText type="section" accessibilityRole="header">
        Anytime
      </ThemedText>
      <Card style={styles.card}>
        <FormError message={error} />
        {rows.map((row, i) => (
          <Fragment key={row.key}>
            {i > 0 ? <View style={[styles.divider, { backgroundColor: theme.border }]} /> : null}
            {row}
          </Fragment>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  card: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});
