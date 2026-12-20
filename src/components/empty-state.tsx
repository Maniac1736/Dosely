import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Icon, type IconName } from './icon';
import { SunGlow } from './illustrations';
import { ThemedText } from './themed-text';

type EmptyStateProps = {
  icon: IconName;
  title: string;
  body: string;
  /** What to do next, e.g. Add prescription. */
  action?: { label: string; onPress: () => void };
};

const SUN = 150;

/** An empty screen as an invitation to act: the icon in a small sun, what's missing and what to do. */
export function EmptyState({ icon, title, body, action }: EmptyStateProps) {
  const theme = useTheme();

  return (
    <View style={styles.root}>
      <View style={styles.sun}>
        <SunGlow size={SUN} style={StyleSheet.absoluteFill} />
        <Icon name={icon} size={32} color={theme.onPrimary} />
      </View>
      <ThemedText type="section" accessibilityRole="header" style={styles.center}>
        {title}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={[styles.center, styles.body]}>
        {body}
      </ThemedText>
      {action ? (
        <View style={styles.action}>
          <Button label={action.label} onPress={action.onPress} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.four,
  },
  sun: {
    width: SUN,
    height: SUN,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.one,
  },
  center: {
    textAlign: 'center',
  },
  body: {
    maxWidth: 320,
  },
  action: {
    alignSelf: 'stretch',
    marginTop: Spacing.two,
  },
});
