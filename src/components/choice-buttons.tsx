import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { Chip } from './chip';
import { ThemedText } from './themed-text';

type ChoiceButtonsProps<T extends string> = {
  label: string;
  options: { value: T; label: string }[];
  /** Null while nothing is chosen yet. */
  value: T | null;
  onChange: (value: T) => void;
};

/** A row of choice chips where exactly one is chosen, e.g. Before food / After food. */
export function ChoiceButtons<T extends string>({
  label,
  options,
  value,
  onChange,
}: ChoiceButtonsProps<T>) {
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
