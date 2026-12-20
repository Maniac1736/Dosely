import type { EpisodeState } from '@/data/episodes';

import { Chip, type ChipTone } from './chip';

const STATE_UI: Record<EpisodeState, { label: string; symbol: string; tone: ChipTone }> = {
  ongoing: { label: 'Ongoing', symbol: '●', tone: 'brand' },
  upcoming: { label: 'Starts soon', symbol: '○', tone: 'brand' },
  finished: { label: 'Finished', symbol: '✓', tone: 'neutral' },
  stopped: { label: 'Stopped', symbol: '■', tone: 'neutral' },
};

/** "● Ongoing", "○ Starts soon", "✓ Finished" or "■ Stopped": symbol and words, not only colour. */
export function EpisodeStateBadge({ state }: { state: EpisodeState }) {
  const ui = STATE_UI[state];
  return <Chip label={ui.label} symbol={ui.symbol} tone={ui.tone} />;
}
