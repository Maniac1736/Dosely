import { useLocalSearchParams } from 'expo-router';

import { EpisodeDetails } from '@/components/episode-details';

/**
 * A past episode opened on top of Add prescription ("Last time you had this"), so going
 * back returns to the form with everything still filled in.
 */
export default function PastEpisodeScreen() {
  const { episodeId } = useLocalSearchParams<{ episodeId: string }>();
  return (
    <EpisodeDetails
      episodeId={episodeId}
      back={{ label: 'Back', fallbackHref: `/history/${episodeId}` }}
    />
  );
}
