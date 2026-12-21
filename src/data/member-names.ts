import type { TFunction } from '@/i18n';

import type { UserProfile } from './types';

export type MemberLabel = {
  /** The nickname if you set one, otherwise their own name. Shown large. */
  title: string;
  /** Their own name, shown smaller under a nickname. Null when there is no nickname. */
  realName: string | null;
};

/** How a family member is shown to you: your private nickname for them, or their name. */
export function memberLabel(
  t: TFunction,
  member: UserProfile,
  nicknames: Record<string, string>
): MemberLabel {
  const name = member.name || t('family.noNameYet');
  const nickname = nicknames[member.uid];
  return nickname ? { title: nickname, realName: name } : { title: name, realName: null };
}
