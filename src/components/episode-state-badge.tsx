import { useTranslation } from 'react-i18next';

import type { EpisodeState } from '@/data/episodes';

import { Chip, type ChipTone } from './chip';

const STATE_UI: Record<EpisodeState, { symbol: string; tone: ChipTone }> = {
  ongoing: { symbol: '●', tone: 'brand' },
  upcoming: { symbol: '○', tone: 'brand' },
  finished: { symbol: '✓', tone: 'neutral' },
  stopped: { symbol: '■', tone: 'neutral' },
};

/** "● Ongoing", "○ Starts soon", "✓ Finished" or "■ Stopped": symbol and words, not only colour. */
export function EpisodeStateBadge({ state }: { state: EpisodeState }) {
  const { t } = useTranslation();
  const ui = STATE_UI[state];
  return <Chip label={t(`episodeState.${state}`)} symbol={ui.symbol} tone={ui.tone} />;
}
