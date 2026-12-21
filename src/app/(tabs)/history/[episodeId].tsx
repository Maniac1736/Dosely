import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EpisodeDetails } from '@/components/episode-details';

/** One episode from the History tab. */
export default function EpisodeDetailScreen() {
  const { t } = useTranslation();
  const { episodeId } = useLocalSearchParams<{ episodeId: string }>();
  return (
    <EpisodeDetails episodeId={episodeId} back={{ label: t('tabs.history'), fallbackHref: '/history' }} />
  );
}
