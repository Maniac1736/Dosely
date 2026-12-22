import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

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
 * three options, or a wrapping row of choice chips for more.
 */
export function ChoiceButtons<T extends string>({
  label,
  options,
  value,
  onChange,
}: ChoiceButtonsProps<T>) {
  if (options.length <= 3) {
    return <SegmentedControl label={label} segments={options} value={value} onChange={onChange} />;
  }
  return (
    <View style={styles.field} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <ThemedText type="defaultBold">{label}</ThemedText>
      <View style={styles.options}>
        {options.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            selected={option.value === value}
            accessibilityRole="radio"
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
