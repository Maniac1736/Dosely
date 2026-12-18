import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { EpisodeStateBadge } from '@/components/episode-state-badge';
import { MedicineCourseCard } from '@/components/medicine-course-card';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { episodeState, groupIntoEpisodes } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { formatEpisodeDates } from '@/data/format';
import { courseDoses, isoDateOf } from '@/data/schedule';
import { useNow } from '@/hooks/use-now';

const BACK = { label: 'History', fallbackHref: '/history' } as const;

/** One episode: its dates and every medicine taken for it, with how regularly. */
export default function EpisodeDetailScreen() {
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, logs, loaded } = useFamilyData();
  const { episodeId } = useLocalSearchParams<{ episodeId: string }>();

  const today = isoDateOf(now);
  const episode = groupIntoEpisodes(medicines.filter((m) => m.ownerUid === me.uid)).find(
    (e) => e.id === episodeId
  );

  if (!episode) {
    return (
      <Screen title={loaded ? 'Not found' : 'Loading…'} back={BACK}>
        {loaded ? (
          <ThemedText themeColor="textSecondary">This episode could not be found.</ThemedText>
        ) : null}
      </Screen>
    );
  }

  const state = episodeState(episode, today);

  return (
    <Screen title={episode.title} back={BACK}>
      <View style={styles.headerFacts}>
        <ThemedText>{formatEpisodeDates(episode.startDate, episode.endDate)}</ThemedText>
        <EpisodeStateBadge state={state} />
      </View>

      <View style={styles.section}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Medicines and course
        </ThemedText>
        {episode.medicines.map((medicine) => (
          <MedicineCourseCard
            key={medicine.id}
            medicine={medicine}
            doses={courseDoses(medicine, logs, today)}
            now={now}
            onEdit={() => router.push({ pathname: '/medicine-form', params: { id: medicine.id } })}
          />
        ))}
      </View>

      {state === 'finished' ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.safety}>
          This is a record of past medicines. Ask your doctor before taking any of them again.
        </ThemedText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerFacts: {
    gap: Spacing.two,
  },
  section: {
    gap: Spacing.three,
    marginTop: Spacing.three,
  },
  safety: {
    marginTop: Spacing.four,
  },
});
