import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EpisodeDetails } from '@/components/episode-details';

/**
 * One of a family member's episodes, opened from their page on the Family tab. View-only
 * for someone else's (only the owner can edit, stop or delete); your own works as in History.
 */
export default function MemberEpisodeScreen() {
  const { t } = useTranslation();
  const { memberId, episodeId } = useLocalSearchParams<{ memberId: string; episodeId: string }>();
  return (
    <EpisodeDetails
      episodeId={episodeId}
      ownerUid={memberId}
      back={{
        label: t('common.back'),
        fallbackHref: { pathname: '/family/[memberId]', params: { memberId } },
      }}
    />
  );
}
