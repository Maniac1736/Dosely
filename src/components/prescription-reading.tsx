import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Spacing } from '@/constants/theme';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';

import { Card } from './card';
import { Icon } from './icon';
import { SunGlow } from './illustrations';
import { ThemedText } from './themed-text';

/** While the AI server reads the photo: the marigold sun, gently breathing, and a spinner. */
export function ReadingPrescription() {
  const { t } = useTranslation();
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduceMotion) {
      scale.setValue(1);
      return;
    }
    const ease = Easing.inOut(Easing.ease);
    const useNativeDriver = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.08, duration: 1100, easing: ease, useNativeDriver }),
        Animated.timing(scale, { toValue: 1, duration: 1100, easing: ease, useNativeDriver }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, scale]);

  return (
    <View style={styles.reading}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <SunGlow size={150} />
      </Animated.View>
      <View style={styles.readingText} accessible accessibilityLiveRegion="polite">
        <ActivityIndicator color={theme.tint} />
        <ThemedText type="item" style={styles.center}>
          {t('reading.reading')}
        </ThemedText>
      </View>
    </View>
  );
}

/** At the top of steps 2 to 4 when the medicines were read from the photo. */
export function ReadFromPhotoBanner() {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <Card tone="soft" style={styles.banner}>
      <View style={styles.row} accessible>
        <Icon name="photo" size={22} color={theme.onTintSoft} />
        <ThemedText type="defaultBold" themeColor="onTintSoft" style={styles.flex}>
          {t('reading.readFromPhoto')}
        </ThemedText>
      </View>
    </Card>
  );
}

/** What the reader wants the person to know, e.g. a line it could not read. */
export function ReadWarnings({ warnings }: { warnings: string[] }) {
  const { t } = useTranslation();
  const theme = useTheme();
  if (warnings.length === 0) return null;
  return (
    <Card tone="warning">
      <View accessible style={styles.warnings}>
        <View style={styles.row}>
          <Icon name="warning" size={20} color={theme.warning} />
          <ThemedText type="defaultBold" themeColor="warningText" style={styles.flex}>
            {t('reading.pleaseNote')}
          </ThemedText>
        </View>
        {warnings.map((warning, i) => (
          <ThemedText key={i} themeColor="warningText">
            {warnings.length > 1 ? `• ${warning}` : warning}
          </ThemedText>
        ))}
      </View>
    </Card>
  );
}

/** Why reading failed, and that typing it in still works. Soft amber, never a dead end. */
export function ReadFailed({ message }: { message: string }) {
  const theme = useTheme();
  return (
    <Card tone="warning">
      <View style={styles.row} accessible accessibilityLiveRegion="polite">
        <Icon name="warning" size={20} color={theme.warning} />
        <ThemedText type="defaultBold" themeColor="warningText" style={styles.flex}>
          {message}
        </ThemedText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  reading: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
  },
  readingText: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
  banner: {
    paddingVertical: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  warnings: {
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
