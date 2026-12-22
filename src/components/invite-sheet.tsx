import { useTranslation } from 'react-i18next';

import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { InviteCodeCard } from './invite-code-card';

type InviteButtonProps = {
  code: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** An ink "+ Invite" button that opens the invite code, Copy and Share in a sheet. */
export function InviteButton({ code, open, onOpenChange }: InviteButtonProps) {
  const { t } = useTranslation();
  return (
    <>
      <Button
        label={t('invite.invite')}
        icon="add"
        variant="outline"
        size="medium"
        fit
        accessibilityLabel={t('invite.inviteLabel')}
        onPress={() => onOpenChange(true)}
      />

      <BottomSheet visible={open} onClose={() => onOpenChange(false)} closeLabel={t('invite.closeInvite')}>
        <InviteCodeCard code={code} bordered={false} />
        <Button label={t('common.close')} variant="secondary" onPress={() => onOpenChange(false)} />
      </BottomSheet>
    </>
  );
}
