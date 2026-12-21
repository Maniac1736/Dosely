import { Linking, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { Icon } from './icon';
import { ThemedText } from './themed-text';

/**
 * On Today when dose reminders are on but the phone doesn't let Dosely show notifications:
 * one line and a button to the app's notification settings.
 */
export function RemindersBlockedBanner() {
  const theme = useTheme();

  return (
    <Card tone="warning" style={styles.card}>
      <View style={styles.row}>
        <Icon name="bell" size={20} color={theme.text} />
        <ThemedText type="small" style={styles.flex}>
          Notifications are off, so Dosely can&apos;t remind you when a dose is due.
        </ThemedText>
      </View>
      <Button
        label="Turn on in settings"
        variant="secondary"
        size="compact"
        accessibilityHint="Opens Dosely's settings on your phone"
        onPress={() => Linking.openSettings().catch(() => {})}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
