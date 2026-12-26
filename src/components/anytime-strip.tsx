import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Spacing } from '@/constants/theme';
import { unscheduledLine } from '@/data/medicine-messages';
import { isoDateOf, type LogIndex } from '@/data/schedule';
import type { Dose, Medicine } from '@/data/types';
import { useDoseAction } from '@/hooks/use-dose-action';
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
  /** The dose a reminder opened Today for, shown highlighted. */
  highlightId?: string;
};

/**
 * "Anytime", at the bottom of Today: medicines with no set time, which are not in the
 * Morning / Afternoon / Night tiles. Any-time doses (tap for I took it / Skip) come first,
 * then "only when needed" medicines with "Took one now". Nothing when there are none.
 */
export function AnytimeStrip({
  doses,
  lines,
  whenNeeded,
  logs,
  now,
  graceMinutes,
  highlightId,
}: AnytimeStripProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { changeStatus, error } = useDoseAction();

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
        highlighted={dose.id === highlightId}
        onChangeStatus={(status, skip) => changeStatus(dose, status, skip)}
      />
    )),
    ...whenNeeded.map((medicine) => (
      <WhenNeededRow
        key={medicine.id}
        medicine={medicine}
        logs={logs}
        now={now}
        line={unscheduledLine(t, medicine, isoDateOf(now))}
      />
    )),
  ];

  return (
    <View style={styles.section}>
      <ThemedText type="section" accessibilityRole="header">
        {t('today.anytime')}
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
