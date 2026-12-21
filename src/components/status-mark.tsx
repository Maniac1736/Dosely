import { useTranslation } from 'react-i18next';

import type { ThemeColor } from '@/constants/theme';
import type { MemberDoseStatus } from '@/data/dose-status';
import type { TFunction } from '@/i18n';

import { StatusBadge, type BadgeStatus } from './status-badge';

/** Badge, text colour and words for each member status. The symbol means colour is never the only cue. */
export const MEMBER_STATUS_UI: Record<
  MemberDoseStatus,
  {
    badge: BadgeStatus;
    /** The same status as readable text. */
    textColor: ThemeColor;
  }
> = {
  missed: { badge: 'missed', textColor: 'dangerText' },
  done: { badge: 'taken', textColor: 'successText' },
  none: { badge: 'pending', textColor: 'textSecondary' },
};

/** "Dose not taken", "All due doses taken" or "Nothing due yet". */
export function memberStatusLabel(t: TFunction, status: MemberDoseStatus): string {
  return t(`memberStatus.${status}`);
}

/** A small filled circle with ✓, ! or –, coloured by a member's status. */
export function StatusMark({ status, size = 24 }: { status: MemberDoseStatus; size?: number }) {
  const { t } = useTranslation();
  const ui = MEMBER_STATUS_UI[status];
  return <StatusBadge status={ui.badge} variant="mark" size={size} label={memberStatusLabel(t, status)} />;
}
