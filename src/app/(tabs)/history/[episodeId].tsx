import { useLocalSearchParams } from 'expo-router';

import { EpisodeDetails } from '@/components/episode-details';

const BACK = { label: 'History', fallbackHref: '/history' } as const;

/** One episode from the History tab. */
export default function EpisodeDetailScreen() {
  const { episodeId } = useLocalSearchParams<{ episodeId: string }>();
  return <EpisodeDetails episodeId={episodeId} back={BACK} />;
}
