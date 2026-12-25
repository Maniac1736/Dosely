import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  ButtonSizes,
  Radius,
  SmallHitSlop,
  Spacing,
  type ButtonSize,
  type ThemeColor,
} from '@/constants/theme';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { ThemedText, type ThemedTextType } from './themed-text';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'text' | 'danger';

type ButtonProps = {
  label: string;
  onPress: () => void;
  /**
   * primary: marigold with ink text, for the one main action. secondary: a soft filled
   * pill with ink text and no border. outline: a 1.5 px border. text: no box. danger:
   * soft red, for Log out and Delete.
   */
  variant?: ButtonVariant;
  /**
   * large (56): only the screen's one main action. medium (48): secondary buttons.
   * small (38, tappable over 48): inline actions. By default a primary button is large,
   * a text button small and the rest medium.
   */
  size?: ButtonSize;
  /** Fits its label instead of filling the width. Small buttons always fit. */
  fit?: boolean;
  icon?: IconName;
  /** Puts the icon after the label, e.g. an arrow on Next. */
  iconAfter?: boolean;
  /** Shows a spinner and ignores taps while something is saving. */
  loading?: boolean;
  disabled?: boolean;
  /** Shown above a disabled button: what's missing, e.g. "Choose at least one time". */
  disabledReason?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

const VARIANTS: Record<ButtonVariant, { fill: ThemeColor | null; text: ThemeColor }> = {
  primary: { fill: 'primary', text: 'onPrimary' },
  secondary: { fill: 'backgroundSelected', text: 'text' },
  outline: { fill: null, text: 'text' },
  text: { fill: null, text: 'tint' },
  danger: { fill: 'dangerSoft', text: 'dangerText' },
};

const LABEL_TYPE: Record<ButtonSize, ThemedTextType> = {
  large: 'buttonLarge',
  medium: 'buttonMedium',
  small: 'buttonSmall',
};

function defaultSize(variant: ButtonVariant): ButtonSize {
  if (variant === 'primary') return 'large';
  if (variant === 'text') return 'small';
  return 'medium';
}

/**
 * The one button used everywhere: a fully round pill in one of three sizes. A disabled
 * button is not a faded marigold: it turns the neutral fill with muted text, and
 * `disabledReason` says above it what's missing.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size,
  fit,
  icon,
  iconAfter = false,
  loading = false,
  disabled = false,
  disabledReason,
  accessibilityLabel,
  accessibilityHint,
  style,
}: ButtonProps) {
  const theme = useTheme();
  const chosen = size ?? defaultSize(variant);
  const dims = ButtonSizes[chosen];
  const hugs = fit ?? chosen === 'small';
  const inactive = disabled || loading;
  // A filled button on a tile turns white (a lighter surface in dark mode) to stand out.
  const softFill = useControlFill('backgroundSelected');
  const neutralFill = useControlFill('backgroundElement');
  const ui = VARIANTS[variant];
  const fill: ThemeColor | null = disabled
    ? variant === 'text'
      ? null
      : neutralFill
    : variant === 'secondary'
      ? softFill
      : ui.fill;
  const color = theme[disabled ? 'textSecondary' : ui.text];

  const button = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={disabled && disabledReason ? disabledReason : accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      hitSlop={chosen === 'small' ? SmallHitSlop : undefined}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: dims.height,
          paddingHorizontal: variant === 'text' ? Spacing.two : dims.paddingHorizontal,
        },
        hugs && styles.fit,
        fill ? { backgroundColor: theme[fill] } : null,
        variant === 'outline' && {
          borderWidth: 1.5,
          borderColor: disabled ? theme.border : theme.borderStrong,
        },
        pressed && styles.pressed,
        disabledReason ? null : style,
      ]}>
      {loading ? <ActivityIndicator color={color} /> : null}
      {icon && !loading && !iconAfter ? <Icon name={icon} size={dims.icon} color={color} /> : null}
      <ThemedText type={LABEL_TYPE[chosen]} style={[styles.label, { color }]}>
        {label}
      </ThemedText>
      {icon && !loading && iconAfter ? <Icon name={icon} size={dims.icon} color={color} /> : null}
    </Pressable>
  );

  if (!disabledReason) return button;
  return (
    <View style={[styles.withReason, hugs && styles.fit, style]}>
      {disabled ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.reason}>
          {disabledReason}
        </ThemedText>
      ) : null}
      {button}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
  },
  fit: {
    alignSelf: 'flex-start',
  },
  label: {
    textAlign: 'center',
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.75,
  },
  withReason: {
    gap: Spacing.two,
  },
  reason: {
    textAlign: 'center',
  },
});
