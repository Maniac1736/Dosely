import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * A row of dots for a form in steps: the steps done and the current one marigold, the
 * current one drawn longer, the rest grey. Screen readers hear "Step 2 of 4".
 */
export function StepDots({ step, count }: { step: number; count: number }) {
  const theme = useTheme();
  return (
    <View style={styles.row} accessible accessibilityLabel={`Step ${step} of ${count}`}>
      {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
        <View
          key={n}
          style={[
            styles.dot,
            n === step && styles.current,
            { backgroundColor: n <= step ? theme.primary : theme.borderStrong },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: Radius.pill,
  },
  current: {
    width: 28,
  },
});
