import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useSession } from '@/data/session';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { FormError } from './form-error';
import { ThemedText } from './themed-text';

/**
 * Covers the screen while the saved login, profile or family is loading, so the wrong
 * screen never flashes. If loading fails, shows the reason and a Log out button.
 */
export function SessionOverlay() {
  const theme = useTheme();
  const { status, error, signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  if (status !== 'loading' && status !== 'error') return null;

  return (
    <View style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: theme.background }]}>
      {status === 'loading' ? (
        <View style={styles.loading} accessible accessibilityLabel="Loading">
          <ActivityIndicator size="large" color={theme.tint} />
          <ThemedText type="section" themeColor="textSecondary">
            Dosely
          </ThemedText>
        </View>
      ) : (
        <Card style={styles.content}>
          <ThemedText type="cardName">Could not load your account</ThemedText>
          <FormError message={error} />
          <Button
            label="Log out"
            variant="secondary"
            loading={signingOut}
            onPress={async () => {
              setSigningOut(true);
              await signOut().finally(() => setSigningOut(false));
            }}
          />
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.gutter,
  },
  loading: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignItems: 'stretch',
    gap: Spacing.three,
  },
});
