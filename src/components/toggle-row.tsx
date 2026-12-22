import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { MinTapTarget, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText, type ThemedTextType } from './themed-text';

/**
 * A setting that is on or off: its name and a line saying what it does on the left, a
 * standard switch on the right. The whole row is one tap target, and the switch never
 * shrinks, so it is always seen in full (a light thumb on a grey or marigold track).
 */
export function ToggleRow({
  label,
  detail,
  leading,
  value,
  disabled = false,
  labelType = 'item',
  onChange,
}: {
  label: string;
  detail?: string;
  /** Something before the text, e.g. an icon. */
  leading?: ReactNode;
  value: boolean;
  disabled?: boolean;
  labelType?: ThemedTextType;
  onChange: (on: boolean) => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={detail}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {leading}
      <View style={styles.text}>
        <ThemedText type={labelType} themeColor={disabled ? 'textSecondary' : 'text'}>
          {label}
        </ThemedText>
        {detail ? (
          <ThemedText type="small" themeColor="textSecondary">
            {detail}
          </ThemedText>
        ) : null}
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        accessible={false}
        importantForAccessibility="no"
        trackColor={{ false: theme.switchTrackOff, true: theme.primary }}
        thumbColor={theme.switchThumb}
        ios_backgroundColor={theme.switchTrackOff}
        style={styles.switch}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: MinTapTarget,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  switch: {
    flexShrink: 0,
  },
  pressed: {
    opacity: 0.75,
  },
});
