import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ButtonHeight, MinTapTarget, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';

export type ButtonVariant = 'primary' | 'secondary' | 'text' | 'danger' | 'ink';

type ButtonProps = {
  label: string;
  onPress: () => void;
  /**
   * primary: marigold with ink text. secondary: a soft grey pill (white on a tile).
   * text: no box. danger: soft red, for Log out and Delete. ink: an ink pill, e.g. Invite.
   */
  variant?: ButtonVariant;
  /** compact: a short pill that fits its label, e.g. Invite in a header. */
  size?: 'large' | 'compact';
  icon?: IconName;
  /** Shows a spinner and ignores taps while something is saving. */
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

const VARIANTS: Record<ButtonVariant, { fill: ThemeColor | null; text: ThemeColor }> = {
  primary: { fill: 'primary', text: 'onPrimary' },
  secondary: { fill: 'backgroundSelected', text: 'text' },
  text: { fill: null, text: 'tint' },
  danger: { fill: 'dangerSoft', text: 'dangerText' },
  ink: { fill: 'ink', text: 'onInk' },
};

/** The one button used everywhere: a pill, full width and 56 tall unless `size` is compact. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'large',
  icon,
  loading = false,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  style,
}: ButtonProps) {
  const theme = useTheme();
  const inactive = disabled || loading;
  const ui = VARIANTS[variant];
  const color = theme[ui.text];
  // A secondary button on a tile turns white (navy in dark mode) so it stands out.
  const softFill = useControlFill('backgroundSelected');
  const fill = variant === 'secondary' ? softFill : ui.fill;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        size === 'compact' ? styles.compact : styles.large,
        variant === 'text' && styles.textButton,
        fill ? { backgroundColor: theme[fill] } : null,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      {loading ? <ActivityIndicator color={color} /> : null}
      {icon && !loading ? (
        <Icon name={icon} size={size === 'compact' ? 18 : 22} color={color} />
      ) : null}
      <ThemedText type="button" style={[styles.label, { color }]}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  large: {
    minHeight: ButtonHeight,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.pill,
  },
  compact: {
    minHeight: MinTapTarget,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.gutter,
    borderRadius: Radius.pill,
  },
  textButton: {
    minHeight: MinTapTarget,
    paddingHorizontal: Spacing.two,
  },
  label: {
    textAlign: 'center',
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.5,
  },
});
