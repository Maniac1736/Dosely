import { Pressable, StyleSheet, View } from 'react-native';

import { MinTapTarget, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';

/** Colour of a tag-style chip. */
export type ChipTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

const TONES: Record<ChipTone, { fill: ThemeColor; text: ThemeColor; icon: ThemeColor }> = {
  neutral: { fill: 'backgroundElement', text: 'text', icon: 'textSecondary' },
  brand: { fill: 'tintSoft', text: 'onTintSoft', icon: 'onTintSoft' },
  success: { fill: 'successSoft', text: 'successText', icon: 'success' },
  warning: { fill: 'warningSoft', text: 'warningText', icon: 'warning' },
  danger: { fill: 'dangerSoft', text: 'dangerText', icon: 'danger' },
};

type ChipProps = {
  label: string;
  /** A symbol in front of the label (✓ ! – ●), so the colour is never the only cue. */
  symbol?: string;
  icon?: IconName;
  tone?: ChipTone;
  /** A choice chip: tappable, marigold when selected. */
  onPress?: () => void;
  selected?: boolean;
  accessibilityLabel?: string;
  /** For choices inside a radio group. */
  accessibilityRole?: 'radio' | 'button';
};

/**
 * A small rounded label: a tag ("● Ongoing", "! Allergy") or, with onPress, a pill-shaped
 * choice of several (Before food / After food), marigold when selected. Neutral tags and
 * unselected choices turn white on a tile.
 */
export function Chip({
  label,
  symbol,
  icon,
  tone = 'neutral',
  onPress,
  selected = false,
  accessibilityLabel,
  accessibilityRole = 'button',
}: ChipProps) {
  const theme = useTheme();
  const soft = useControlFill('backgroundElement');

  if (onPress) {
    return (
      <Pressable
        accessibilityRole={accessibilityRole}
        accessibilityState={accessibilityRole === 'radio' ? { checked: selected } : { selected }}
        accessibilityLabel={accessibilityLabel ?? label}
        onPress={onPress}
        style={({ pressed }) => [
          styles.choice,
          { backgroundColor: selected ? theme.primary : theme[soft] },
          pressed && styles.pressed,
        ]}>
        {selected ? (
          <Icon name="check" size={18} color={theme.onPrimary} />
        ) : icon ? (
          <Icon name={icon} size={18} color={theme.text} />
        ) : null}
        <ThemedText type="defaultBold" themeColor={selected ? 'onPrimary' : 'text'}>
          {label}
        </ThemedText>
      </Pressable>
    );
  }

  const ui = TONES[tone];
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel ?? label}
      style={[styles.tag, { backgroundColor: theme[tone === 'neutral' ? soft : ui.fill] }]}>
      {icon ? <Icon name={icon} size={16} color={theme[ui.icon]} /> : null}
      <ThemedText type="smallBold" themeColor={ui.text}>
        {symbol ? `${symbol} ${label}` : label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.twoHalf,
    paddingVertical: Spacing.one + 1,
    borderRadius: Radius.small,
  },
  choice: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    minHeight: MinTapTarget,
    paddingHorizontal: Spacing.gutter,
    borderRadius: Radius.pill,
  },
  pressed: {
    opacity: 0.75,
  },
});
