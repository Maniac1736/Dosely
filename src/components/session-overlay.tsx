import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useSession } from '@/data/session';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { SunGlow } from './illustrations';
import { FormError } from './form-error';
import { ThemedText } from './themed-text';

/**
 * Covers the screen while the saved login, profile or family is loading, so the wrong
 * screen never flashes. If loading fails, shows the reason and a Log out button.
 */
export function SessionOverlay() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { status, error, signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  if (status !== 'loading' && status !== 'error') return null;

  return (
    <View style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: theme.background }]}>
      {status === 'loading' ? (
        <View style={styles.loading} accessible accessibilityLabel={t('common.loading')}>
          <View style={styles.sun}>
            <SunGlow size={180} style={StyleSheet.absoluteFill} />
            <ActivityIndicator size="large" color={theme.onPrimary} />
          </View>
          <ThemedText type="title">Dosely</ThemedText>
        </View>
      ) : (
        <Card style={styles.content}>
          <ThemedText type="cardName">{t('session.couldNotLoad')}</ThemedText>
          <FormError message={error} />
          <Button
            label={t('session.logOut')}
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
  sun: {
    width: 180,
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
