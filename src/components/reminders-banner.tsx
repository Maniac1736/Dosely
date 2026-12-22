import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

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
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <Card tone="warning" style={styles.card}>
      <View style={styles.row}>
        <Icon name="bell" size={20} color={theme.text} />
        <ThemedText type="small" style={styles.flex}>
          {t('remindersBanner.off')}
        </ThemedText>
      </View>
      <Button
        label={t('remindersBanner.turnOn')}
        variant="secondary"
        size="medium"
        fit
        accessibilityHint={t('remindersBanner.turnOnHint')}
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
