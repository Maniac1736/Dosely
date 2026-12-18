import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { InviteCodeCard } from './invite-code-card';

type InviteButtonProps = {
  code: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** An ink "+ Invite" button on the header that opens the invite code, Copy and Share in a sheet. */
export function InviteButton({ code, open, onOpenChange }: InviteButtonProps) {
  const theme = useTheme();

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

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => onOpenChange(false)}>
        <View style={[styles.backdrop, { backgroundColor: theme.scrim }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Close invite"
            onPress={() => onOpenChange(false)}
          />
          <SafeAreaView
            edges={['bottom']}
            style={[styles.sheet, { backgroundColor: theme.backgroundElement }]}>
            <View style={[styles.handle, { backgroundColor: theme.border }]} />
            <InviteCodeCard code={code} bordered={false} />
            <Button label="Close" variant="secondary" onPress={() => onOpenChange(false)} />
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
    paddingTop: Spacing.twoHalf,
    borderTopLeftRadius: Radius.box,
    borderTopRightRadius: Radius.box,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: Radius.pill,
    marginBottom: Spacing.two,
  },
});
