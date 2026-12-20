import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { formatTime, withFoodLabel } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import { useSession } from '@/data/session';
import type { SkipDetails } from '@/data/skip-reasons';
import type { Dose, DoseStatus } from '@/data/types';
import { useShadows, useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { MedicineWarningBadge } from './health-warning';
import { SkipReasonChoices } from './skip-reason-choices';
import { StatusBadge } from './status-badge';
import { ThemedText } from './themed-text';

type NeedsActionCardProps = {
  dose: Dose;
  /** missed: past its grace period. due: its time has come, still inside the grace period. */
  kind: 'missed' | 'due';
  /** How many other doses also need action. */
  more: number;
  onChangeStatus: (status: DoseStatus, skip?: SkipDetails | null) => void;
};

/**
 * The dark card at the top of Today, shown only while a dose is missed or due now: its
 * status, time, name and dose, then "I took it" and "Skip".
 */
export function NeedsActionCard({ dose, kind, more, onChangeStatus }: NeedsActionCardProps) {
  const { members } = useSession();
  const [choosingReason, setChoosingReason] = useState(false);
  const { medicine } = dose;
  const title = [medicine.name, medicine.strength].filter(Boolean).join(' ');
  const time = formatTime(dose.scheduledAt);
  // An any-time dose has no clock time to show, only its day.
  const when = medicine.anyTime
    ? kind === 'missed'
      ? 'Was due today, any time'
      : 'Due today, any time'
    : kind === 'missed'
      ? `Was due ${time}`
      : `Due ${time}`;

  return (
    <View accessibilityLiveRegion="polite">
      <Card tone="raised" style={styles.card}>
        <View style={styles.top}>
          <StatusBadge status={kind} variant="pill" />
          <ThemedText type="smallBold" themeColor="onHeroMuted">
            {when}
          </ThemedText>
        </View>
        <ThemedText type="hero" themeColor="onHero" accessibilityRole="header">
          {title}
        </ThemedText>
        <ThemedText themeColor="onHeroMuted">{withFoodLabel(medicine.withFood)}</ThemedText>
        <MedicineWarningBadge matches={medicineWarnings(medicine, members)} />

        <View style={styles.actions}>
          {choosingReason ? (
            <SkipReasonChoices
              onInk
              medicineName={medicine.name}
              onCancel={() => setChoosingReason(false)}
              onSkip={(skip) => {
                setChoosingReason(false);
                onChangeStatus('skipped', skip);
              }}
            />
          ) : (
            <View style={styles.buttons}>
              <View style={styles.grow}>
                <Button
                  label="I took it"
                  accessibilityLabel={`Mark ${medicine.name} as taken`}
                  onPress={() => onChangeStatus('taken')}
                />
              </View>
              <Button
                label="Skip"
                variant="onInk"
                accessibilityLabel={`Skip ${medicine.name}`}
                accessibilityHint="Asks why, then skips this dose"
                onPress={() => setChoosingReason(true)}
              />
            </View>
          )}
        </View>

        {more > 0 ? (
          <ThemedText type="smallBold" themeColor="onHeroMuted" style={styles.more}>
            +{more} more {more === 1 ? 'needs' : 'need'} action below
          </ThemedText>
        ) : null}
      </Card>
    </View>
  );
}

/** "All done for today", in the same spot, once nothing is left. */
export function AllDoneCard({ taken, total }: { taken: number; total: number }) {
  const theme = useTheme();
  const shadows = useShadows();
  const allTaken = taken === total;

  return (
    <Card style={[styles.done, { boxShadow: shadows.object, borderColor: theme.border }]}>
      <StatusBadge status={allTaken ? 'taken' : 'skipped'} variant="mark" size={44} />
      <View style={styles.grow}>
        <ThemedText type="cardName" accessibilityRole="header">
          {allTaken ? 'All done for today' : 'Nothing left for today'}
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          {allTaken
            ? `You took all ${total} ${total === 1 ? 'dose' : 'doses'}. See you tomorrow.`
            : `${taken} of ${total} taken. The rest were skipped.`}
        </ThemedText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.gutter,
    gap: Spacing.one,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  actions: {
    marginTop: Spacing.three,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.twoHalf,
  },
  grow: {
    flex: 1,
  },
  more: {
    textAlign: 'center',
    marginTop: Spacing.twoHalf,
  },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.gutter,
  },
});
