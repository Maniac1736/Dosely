import { PersonColors, type PersonColor } from '@/constants/theme';
import { useSession } from '@/data/session';

import { useResolvedScheme } from './use-theme';

/**
 * A family member's own colour (see PersonColors), given by the order they joined the
 * family, so it stays the same on every screen and every phone.
 */
export function usePersonColor(uid: string): PersonColor {
  const { members } = useSession();
  const palette = PersonColors[useResolvedScheme()];
  const joined = members.findIndex((m) => m.uid === uid);
  // Not in the loaded list (yet): a steady colour from their id, never a flicker.
  const index = joined >= 0 ? joined : [...uid].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return palette[index % palette.length];
}
