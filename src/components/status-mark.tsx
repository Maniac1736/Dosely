import type { ThemeColor } from '@/constants/theme';
import type { MemberDoseStatus } from '@/data/dose-status';

import { StatusBadge, type BadgeStatus } from './status-badge';

/** Badge, text colour and words for each member status. The symbol means colour is never the only cue. */
export const MEMBER_STATUS_UI: Record<
  MemberDoseStatus,
  {
    badge: BadgeStatus;
    /** The same status as readable text. */
    textColor: ThemeColor;
    label: string;
  }
> = {
  missed: { badge: 'missed', textColor: 'dangerText', label: 'Dose not taken' },
  done: { badge: 'taken', textColor: 'successText', label: 'All due doses taken' },
  none: { badge: 'pending', textColor: 'textSecondary', label: 'Nothing due yet' },
};

/** A small filled circle with ✓, ! or –, coloured by a member's status. */
export function StatusMark({ status, size = 24 }: { status: MemberDoseStatus; size?: number }) {
  const ui = MEMBER_STATUS_UI[status];
  return <StatusBadge status={ui.badge} variant="mark" size={size} label={ui.label} />;
}
