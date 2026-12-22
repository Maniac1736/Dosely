import type { ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { FieldFocusContext } from '@/hooks/use-keyboard';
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
 * add menu, the medicine actions and every "Are you sure?". It moves up above the keyboard
 * when a field in it has focus.
 */
export function BottomSheet({
  visible,
  onClose,
  closeLabel,
  locked = false,
  children,
}: BottomSheetProps) {
  const { t } = useTranslation();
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
      <KeyboardAvoidingView
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        style={[styles.backdrop, { backgroundColor: theme.scrim }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel={closeLabel ?? t('common.close')}
          onPress={close}
        />
        <SafeAreaView
          edges={['bottom']}
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: theme.surface }]}>
          {/* A tap on the sheet outside a field or button closes the keyboard. */}
          <Pressable accessible={false} onPress={Keyboard.dismiss} style={styles.content}>
            <View style={[styles.handle, { backgroundColor: theme.border }]} />
            {/* Fields here don't scroll the page behind. */}
            <FieldFocusContext value={null}>{children}</FieldFocusContext>
          </Pressable>
        </SafeAreaView>
      </KeyboardAvoidingView>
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
    borderTopLeftRadius: Radius.card,
    borderTopRightRadius: Radius.card,
  },
  content: {
    gap: Spacing.three,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: Radius.pill,
    marginBottom: Spacing.two,
  },
});
