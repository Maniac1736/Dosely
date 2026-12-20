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
  return (
    <>
      <Button
        label="Invite"
        icon="add"
        variant="ink"
        size="compact"
        accessibilityLabel="Invite someone to the family"
        onPress={() => onOpenChange(true)}
      />

      <BottomSheet visible={open} onClose={() => onOpenChange(false)} closeLabel="Close invite">
        <InviteCodeCard code={code} bordered={false} />
        <Button label="Close" variant="secondary" onPress={() => onOpenChange(false)} />
      </BottomSheet>
    </>
  );
}
