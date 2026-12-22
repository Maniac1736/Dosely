import { Pressable, StyleSheet, View } from 'react-native';

import { ControlSizes, Radius, Spacing } from '@/constants/theme';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

export type Segment<T extends string> = {
  value: T;
  label: string;
  /** Read out instead of the label, e.g. with what the choice means. */
  accessibilityLabel?: string;
};

/**
 * A choice between two or three options in one rounded container, 48 tall, with the
 * chosen part filled marigold: "At set times | Any time of day", the theme, the text size.
 * Labels wrap onto a second line (and the control grows) rather than being cut off.
 */
export function SegmentedControl<T extends string>({
  label,
  showLabel = true,
  segments,
  value,
  onChange,
}: {
  /** Read out for the whole control, and shown above it unless showLabel is false. */
  label: string;
  showLabel?: boolean;
  segments: Segment<T>[];
  /** Null while nothing is chosen yet. */
  value: T | null;
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];

  return (
    <View style={styles.field}>
      {showLabel ? <ThemedText type="defaultBold">{label}</ThemedText> : null}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={[styles.track, { backgroundColor: fill }]}>
        {segments.map((segment) => {
          const selected = segment.value === value;
          return (
            <Pressable
              key={segment.value}
              accessibilityRole="radio"
              accessibilityLabel={segment.accessibilityLabel ?? segment.label}
              accessibilityState={{ selected, checked: selected }}
              onPress={() => onChange(segment.value)}
              style={({ pressed }) => [
                styles.segment,
                selected && { backgroundColor: theme.primary },
                pressed && !selected && styles.pressed,
              ]}>
              <ThemedText
                type="buttonMedium"
                themeColor={selected ? 'onPrimary' : 'text'}
                style={styles.label}>
                {segment.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const INSET = 4;

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
  },
  track: {
    flexDirection: 'row',
    minHeight: ControlSizes.segmented,
    padding: INSET,
    borderRadius: Radius.pill,
  },
  segment: {
    flex: 1,
    minHeight: ControlSizes.segmented - INSET * 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
  },
  label: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
