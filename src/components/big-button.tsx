import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

type BigButtonProps = {
  label: string;
  onPress: () => void;
  /** primary: filled peach. secondary: outlined. danger: outlined red, for Log out. */
  variant?: 'primary' | 'secondary' | 'danger';
  /** Shows a spinner and ignores taps while something is saving. */
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
};

/** A full-width, extra-tall button. */
export function BigButton({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  accessibilityHint,
}: BigButtonProps) {
  const theme = useTheme();
  const inactive = disabled || loading;
  const filled = variant === 'primary';
  const color = filled ? theme.onPrimary : variant === 'danger' ? theme.dangerText : theme.tint;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        filled
          ? { backgroundColor: theme.primary, borderColor: theme.primary }
          : { backgroundColor: theme.backgroundElement, borderColor: color },
        (pressed || disabled) && styles.dimmed,
      ]}>
      {loading ? <ActivityIndicator color={color} /> : null}
      <ThemedText type="button" style={{ color }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MinTapTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.medium,
    borderWidth: 2,
  },
  dimmed: {
    opacity: 0.6,
  },
});
