import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { TIMES_OF_DAY, timeOfDay, type TimeOfDay } from '@/data/format';
import type { Dose } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

import { DoseCard } from './dose-card';
import { FormError } from './form-error';
import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';

const SECTION_ICONS: Record<TimeOfDay, IconName> = {
  Morning: 'morning',
  Afternoon: 'afternoon',
  Night: 'night',
};

type DoseSectionsProps = {
  doses: Dose[];
  now: number;
  /** The grace period of the person these doses belong to. */
  graceMinutes: number;
  /** Shown when there are no doses. */
  emptyText?: string;
};

/**
 * Doses grouped into Morning / Afternoon / Night. Buttons appear only on doses the
 * current user owns; everyone else's doses are view-only.
 */
export function DoseSections({
  doses,
  now,
  graceMinutes,
  emptyText = 'No doses today.',
}: DoseSectionsProps) {
  const theme = useTheme();
  const me = useCurrentUser();
  const { setDoseStatus } = useFamilyData();
  const [error, setError] = useState<string | null>(null);

  if (doses.length === 0) {
    return <ThemedText themeColor="textSecondary">{emptyText}</ThemedText>;
  }

  const sorted = [...doses].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

  return (
    <>
      <FormError message={error} />
      {TIMES_OF_DAY.map((section) => {
        const sectionDoses = sorted.filter((d) => timeOfDay(d.scheduledAt) === section);
        if (sectionDoses.length === 0) return null;
        return (
          <View key={section} style={styles.section}>
            <View style={styles.sectionHeader}>
              <Icon name={SECTION_ICONS[section]} size={28} color={theme.tint} />
              <ThemedText type="subtitle" accessibilityRole="header">
                {section}
              </ThemedText>
            </View>
            {sectionDoses.map((dose) => (
              <DoseCard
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
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});
