import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { MedicineCourseCard } from '@/components/medicine-course-card';
import { OutcomeBadge } from '@/components/outcome-badge';
import { PrescriptionPhotos } from '@/components/prescription-photos';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useDoses } from '@/data/dose-store';
import { formatEpisodeDates } from '@/data/format';
import { getEpisode, getMember, medicinesForEpisode, pastDosesForMedicine } from '@/data/queries';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

const BACK = { label: 'History', fallbackHref: '/history' } as const;

export default function EpisodeDetailScreen() {
  const theme = useTheme();
  const now = useNow();
  const { doses: todaysDoses } = useDoses();
  const { episodeId } = useLocalSearchParams<{ episodeId: string }>();
  const episode = getEpisode(episodeId);

  if (!episode) {
    return (
      <Screen title="Not found" back={BACK}>
        <ThemedText themeColor="textSecondary">This episode could not be found.</ThemedText>
      </Screen>
    );
  }

  const member = getMember(episode.memberId);
  const medicines = medicinesForEpisode(episode.id);

  return (
    <Screen title={episode.title} back={BACK}>
      {/* Header */}
      <View style={styles.headerFacts}>
        <ThemedText type="defaultBold">{member?.name}</ThemedText>
        <ThemedText>{formatEpisodeDates(episode.startDate, episode.endDate)}</ThemedText>
        <View style={styles.row}>
          <Icon name="doctor" size={24} color={theme.tint} />
          <ThemedText>{episode.doctor}</ThemedText>
        </View>
        <OutcomeBadge outcome={episode.outcome} />
      </View>

      {/* Prescription photos */}
      <Section title="Prescription photos">
        <PrescriptionPhotos photos={episode.prescriptionPhotos} />
      </Section>

      {/* Medicines and course */}
      <Section title="Medicines and course">
        {medicines.length === 0 ? (
          <ThemedText themeColor="textSecondary">No medicines recorded.</ThemedText>
        ) : (
          medicines.map((medicine) => (
            <MedicineCourseCard
              key={medicine.id}
              medicine={medicine}
              episodeStartDate={episode.startDate}
              // Past courses have a dose history; ongoing ones only have today's doses so far.
              doses={[
                ...pastDosesForMedicine(medicine.id),
                ...todaysDoses.filter((d) => d.medicineId === medicine.id),
              ]}
              now={now}
            />
          ))
        )}
      </Section>

      {/* Notes */}
      {episode.notes ? (
        <Section title="Notes">
          <View style={[styles.notes, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText>{episode.notes}</ThemedText>
          </View>
        </Section>
      ) : null}

      {/* Safety line */}
      <ThemedText type="small" themeColor="textSecondary" style={styles.safety}>
        This is a record of a past prescription. Ask your doctor before taking any of these
        medicines again.
      </ThemedText>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="subtitle" accessibilityRole="header">
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  headerFacts: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  section: {
    gap: Spacing.three,
    marginTop: Spacing.three,
  },
  notes: {
    padding: Spacing.three,
    borderRadius: Radius.medium,
  },
  safety: {
    marginTop: Spacing.four,
  },
});
