import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { StatusBadge } from './status-badge';
import { ThemedText } from './themed-text';

/** A clear error box under a form. Renders nothing when there is no message. */
export function FormError({ message }: { message: string | null }) {
  const theme = useTheme();
  if (!message) return null;

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.box, { backgroundColor: theme.dangerSoft, borderColor: theme.danger }]}>
      <StatusBadge status="missed" variant="mark" size={22} label="Error" />
      <ThemedText type="defaultBold" themeColor="dangerText" style={styles.text}>
        {message}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.twoHalf,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1.5,
  },
  text: {
    flex: 1,
  },
});
