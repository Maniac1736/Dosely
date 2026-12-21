import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EpisodeDetails } from '@/components/episode-details';

/**
 * A past episode opened on top of Add prescription ("Last time you had this"), so going
 * back returns to the form with everything still filled in.
 */
export default function PastEpisodeScreen() {
  const { t } = useTranslation();
  const { episodeId } = useLocalSearchParams<{ episodeId: string }>();
  return (
    <EpisodeDetails
      episodeId={episodeId}
      back={{ label: t('common.back'), fallbackHref: `/history/${episodeId}` }}
    />
  );
}
