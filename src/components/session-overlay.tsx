import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { FadeOut } from 'react-native-reanimated';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useFamilyData } from '@/data/family-data';
import { useSession } from '@/data/session';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { FormError } from './form-error';
import { SyringeLoader } from './syringe-loader';
import { ThemedText } from './themed-text';

/**
 * Covers the screen while the saved login, profile or family is loading, and then until
 * the family's medicines have loaded, so the wrong screen (or a half-empty Today) never
 * flashes. Meanwhile a syringe fills with medicine; it fades away once everything is in.
 * If loading fails, shows the reason and a Log out button.
 */
export function SessionOverlay() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { status, error, signOut } = useSession();
  const familyData = useFamilyData();
  const [signingOut, setSigningOut] = useState(false);

  // Once in a family, Today waits for the medicines; an error there shows on Today itself.
  const medicinesLoading = status === 'ready' && !familyData.loaded && !familyData.error;
  const loading = status === 'loading' || medicinesLoading;
  if (!loading && status !== 'error') return null;

  return (
    <Animated.View
      exiting={FadeOut.duration(250)}
      style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: theme.background }]}>
      {loading ? (
        <View
          style={styles.loading}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t('common.loading')}>
          <SyringeLoader />
          <View style={styles.words}>
            <ThemedText type="title">Dosely</ThemedText>
            <ThemedText themeColor="textSecondary">
              {medicinesLoading ? t('today.loading') : t('common.loading')}
            </ThemedText>
          </View>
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
    </Animated.View>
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
    gap: Spacing.four,
  },
  words: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignItems: 'stretch',
    gap: Spacing.three,
  },
});
