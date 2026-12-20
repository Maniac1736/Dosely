import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ButtonHeight, MinTapTarget, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'text'
  | 'textOnInk'
  | 'danger'
  | 'onInk'
  | 'ink';

type ButtonProps = {
  label: string;
  onPress: () => void;
  /**
   * primary: marigold with ink text. secondary: outlined. text: no box (textOnInk: the
   * same on an ink card). danger: red, for Log out and Delete. onInk: outlined, for use on
   * the dark "needs action" card. ink: a filled ink button, for the marigold header.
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

const VARIANTS: Record<
  ButtonVariant,
  { fill: ThemeColor | null; border: ThemeColor | null; text: ThemeColor; icon?: ThemeColor }
> = {
  primary: { fill: 'primary', border: null, text: 'onPrimary' },
  secondary: { fill: 'backgroundElement', border: 'borderStrong', text: 'text' },
  text: { fill: null, border: null, text: 'tint' },
  textOnInk: { fill: null, border: null, text: 'primary' },
  danger: { fill: 'dangerSoft', border: 'danger', text: 'dangerText' },
  onInk: { fill: null, border: 'heroBorder', text: 'onHero' },
  ink: { fill: 'headerButton', border: null, text: 'onHeaderButton', icon: 'headerButtonIcon' },
};

/** The one button used everywhere. Full width and 54 tall, unless `size` is compact. */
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
        (variant === 'text' || variant === 'textOnInk') && styles.textButton,
        ui.fill ? { backgroundColor: theme[ui.fill] } : null,
        ui.border ? { borderColor: theme[ui.border], borderWidth: 1.5 } : null,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      {loading ? <ActivityIndicator color={color} /> : null}
      {icon && !loading ? (
        <Icon name={icon} size={size === 'compact' ? 18 : 22} color={theme[ui.icon ?? ui.text]} />
      ) : null}
      <ThemedText type={size === 'compact' ? 'defaultBold' : 'button'} style={[styles.label, { color }]}>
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
    borderRadius: Radius.medium,
  },
  compact: {
    minHeight: MinTapTarget,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.three,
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
