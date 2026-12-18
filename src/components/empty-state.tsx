import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';

type EmptyStateProps = {
  icon: IconName;
  title: string;
  body: string;
  /** What to do next, e.g. Add prescription. */
  action?: { label: string; onPress: () => void };
};

/** An empty screen as an invitation to act: an icon, what's missing and what to do. */
export function EmptyState({ icon, title, body, action }: EmptyStateProps) {
  const theme = useTheme();

  return (
    <Card style={styles.card}>
      <View style={[styles.icon, { backgroundColor: theme.tintSoft }]}>
        <Icon name={icon} size={32} color={theme.onTintSoft} />
      </View>
      <ThemedText type="section" accessibilityRole="header">
        {title}
      </ThemedText>
      <ThemedText themeColor="textSecondary">{body}</ThemedText>
      {action ? (
        <View style={styles.action}>
          <Button label={action.label} onPress={action.onPress} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.four,
    gap: Spacing.two,
  },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  action: {
    marginTop: Spacing.two,
  },
});
