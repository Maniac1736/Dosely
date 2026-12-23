import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useFontScale } from '@/hooks/use-theme';

import { Chip } from './chip';
import { SegmentedControl } from './segmented-control';
import { ThemedText } from './themed-text';

type ChoiceButtonsProps<T extends string> = {
  label: string;
  options: { value: T; label: string }[];
  /** Null while nothing is chosen yet. */
  value: T | null;
  onChange: (value: T) => void;
};

/**
 * Choosing exactly one, e.g. Before food / After food: a segmented control for two or
 * three options, or equal-width choice chips for more, as many to a row as the longest
 * label allows (fewer with larger text).
 */
export function ChoiceButtons<T extends string>({
  label,
  options,
  value,
  onChange,
}: ChoiceButtonsProps<T>) {
  const scale = useFontScale();
  const [width, setWidth] = useState(0);
  if (options.length <= 3) {
    return <SegmentedControl label={label} segments={options} value={value} onChange={onChange} />;
  }
  // About 8 points a letter at 16 points, plus the chip's padding.
  const longest = Math.max(...options.map((o) => o.label.length));
  const minWidth = (longest * 8 + 40) * scale;
  const fit = Math.max(1, Math.min(options.length, Math.floor((width + GAP) / (minWidth + GAP))));
  // Rows as even as they can be: four options in 2 + 2, not 3 + 1.
  const columns = Math.ceil(options.length / Math.ceil(options.length / fit));
  // Rounded down, so rounding never pushes the last chip of a row onto the next one.
  const chipWidth = width > 0 ? Math.floor((width - GAP * (columns - 1)) / columns) : undefined;
  return (
    <View style={styles.field} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <ThemedText type="defaultBold">{label}</ThemedText>
      <View style={styles.options} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {options.map((option) => (
          <View key={option.value} style={chipWidth ? { width: chipWidth } : null}>
            <Chip
              label={option.label}
              selected={option.value === value}
              accessibilityRole="radio"
              onPress={() => onChange(option.value)}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

const GAP = Spacing.two;

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
  },
  options: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
});
