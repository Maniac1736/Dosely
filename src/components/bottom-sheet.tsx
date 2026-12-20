import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';

type BottomSheetProps = {
  visible: boolean;
  /** Called by a tap on the dimmed page and by Android's back button. */
  onClose: () => void;
  /** Read out for the dimmed page behind, e.g. "Close". */
  closeLabel?: string;
  /** While true, taps outside and the back button do nothing (e.g. while deleting). */
  locked?: boolean;
  children: ReactNode;
};

/**
 * A rounded sheet that slides up from the bottom over a dimmed page: the invite code, the
 * add menu, the medicine actions and every "Are you sure?".
 */
export function BottomSheet({
  visible,
  onClose,
  closeLabel = 'Close',
  locked = false,
  children,
}: BottomSheetProps) {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const close = () => {
    if (!locked) onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      // With Reduce Motion on it fades in instead of sliding.
      animationType={reduceMotion ? 'fade' : 'slide'}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}>
      <View style={[styles.backdrop, { backgroundColor: theme.scrim }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={close}
        />
        <SafeAreaView
          edges={['bottom']}
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: theme.surface }]}>
          <View style={[styles.handle, { backgroundColor: theme.border }]} />
          {children}
        </SafeAreaView>
      </View>
    </Modal>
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
