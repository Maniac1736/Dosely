import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MaxContentWidth, MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { BigButton } from './big-button';
import { Icon } from './icon';
import { InviteCodeCard } from './invite-code-card';
import { ThemedText } from './themed-text';

type InviteButtonProps = {
  code: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** A small "Invite" button that opens the invite code, Copy and Share in a sheet. */
export function InviteButton({ code, open, onOpenChange }: InviteButtonProps) {
  const theme = useTheme();

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Invite someone to the family"
        onPress={() => onOpenChange(true)}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.tintSoft },
          pressed && styles.pressed,
        ]}>
        <Icon name="personAdd" size={22} color={theme.tint} />
        <ThemedText type="smallBold" themeColor="tint">
          Invite
        </ThemedText>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => onOpenChange(false)}>
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Close invite"
            onPress={() => onOpenChange(false)}
          />
          <SafeAreaView
            edges={['bottom']}
            style={[styles.sheet, { backgroundColor: theme.backgroundElement }]}>
            <InviteCodeCard code={code} bordered={false} />
            <BigButton label="Close" variant="secondary" onPress={() => onOpenChange(false)} />
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MinTapTarget - 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  pressed: {
    opacity: 0.7,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
    borderTopLeftRadius: Radius.large,
    borderTopRightRadius: Radius.large,
  },
});
