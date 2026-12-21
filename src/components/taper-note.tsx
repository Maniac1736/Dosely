import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Spacing } from '@/constants/theme';
import { stepProgress } from '@/data/schedule';
import type { Medicine } from '@/data/types';

import { Chip } from './chip';
import { ThemedText } from './themed-text';

/**
 * For a changing (tapering) dose on one day: where the course is, e.g. "2 tablets today
 * (day 2 of 3), then 1 tablet for 5 days", and on the first day of a new step a chip
 * "Dose changes today: now 1 tablet". Nothing for a medicine with a single dose.
 */
export function TaperNote({ medicine, date }: { medicine: Medicine; date: string }) {
  const { t } = useTranslation();
  const progress = stepProgress(t, medicine, date);
  if (!progress) return null;
  return (
    <View style={styles.root}>
      {progress.change ? <Chip label={progress.change} symbol="●" tone="brand" /> : null}
      <ThemedText type="small" themeColor="textSecondary">
        {progress.line}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Spacing.one,
  },
});
