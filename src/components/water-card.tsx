import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Radius, Spacing } from '@/constants/theme';
import { dataErrorMessage } from '@/data/firebase-errors';
import { litres } from '@/data/water';
import { useWater } from '@/data/water-data';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { FormError } from './form-error';
import { Icon } from './icon';
import { useScrollIntoView } from './screen';
import { ThemedText } from './themed-text';

/** A tumbler: filled with water once drunk, an outline while still to come. */
function Glass({ full, size }: { full: boolean; size: number }) {
  const theme = useTheme();
  const outline = full ? theme.water : theme.borderStrong;
  return (
    <Svg width={size * 0.8} height={size} viewBox="0 0 24 30">
      <Path
        d="M3 3 L21 3 L18.6 27 L5.4 27 Z"
        fill={full ? theme.waterSoft : 'none'}
        stroke={outline}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {full ? <Path d="M4.6 10 L19.4 10 L18.6 27 L5.4 27 Z" fill={theme.water} /> : null}
    </Svg>
  );
}

/**
 * Today's water: a glass per glass of the goal (filled once drunk), "5 of 8 glasses", a
 * big "+1 glass" and a small undo for the last one. Once the goal is reached it says so,
 * gently, and reminders stop for the day. Only shown while the water reminder is on.
 *
 * With `reveal` (a water reminder was tapped), the page scrolls to it, then `onRevealed`.
 */
export function WaterCard({ reveal = false, onRevealed }: { reveal?: boolean; onRevealed?: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const scale = useFontScale();
  const { settings, glasses, addGlass, undoGlass } = useWater();
  const [error, setError] = useState<string | null>(null);
  const goal = settings.goalGlasses;
  const reached = glasses >= goal;
  const glassSize = 30 * Math.min(scale, 1.2);
  const ref = useRef<ViewInstance>(null);
  const scrollIntoView = useScrollIntoView();
  // Latest callbacks, so a re-render doesn't restart the wait below.
  const latest = useRef({ scrollIntoView, onRevealed });
  useEffect(() => {
    latest.current = { scrollIntoView, onRevealed };
  });

  useEffect(() => {
    if (!reveal) return;
    // Once the page has laid out (Today may only just have opened).
    const timer = setTimeout(() => {
      latest.current.scrollIntoView?.(ref.current);
      latest.current.onRevealed?.();
    }, 400);
    return () => clearTimeout(timer);
  }, [reveal]);

  const run = (action: () => Promise<void>) => {
    setError(null);
    action().catch((e) => setError(dataErrorMessage(e)));
  };

  return (
    <View
      ref={ref}
      style={[styles.card, { backgroundColor: reached ? theme.successSoft : theme.waterSoft }]}>
      <View style={styles.header}>
        <Icon name="water" size={22} color={reached ? theme.success : theme.water} />
        <ThemedText type="section" accessibilityRole="header" style={styles.flex}>
          {t('waterCard.title')}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('waterCard.settings')}
          hitSlop={8}
          onPress={() => router.push('/water')}
          style={({ pressed }) => [styles.settings, pressed && styles.pressed]}>
          <Icon name="settings" size={22} color={theme.textSecondary} />
        </Pressable>
      </View>

      <View
        style={styles.glasses}
        accessible
        accessibilityLabel={t('waterCard.glassesToday', { glasses, count: goal })}>
        {Array.from({ length: Math.max(goal, glasses) }, (_, i) => (
          <Glass key={i} full={i < glasses} size={glassSize} />
        ))}
      </View>

      <View accessibilityLiveRegion="polite">
        <ThemedText type="item">
          {t('waterCard.glassesOf', { glasses, count: goal })}
        </ThemedText>
        <ThemedText type="small" themeColor={reached ? 'successText' : 'textSecondary'}>
          {reached
            ? t('waterCard.reached', { amount: litres(t, glasses) })
            : t('waterCard.toGo', { amount: litres(t, goal - glasses), total: litres(t, goal) })}
        </ThemedText>
      </View>

      <Button
        label={t('waterCard.addGlass')}
        variant={reached ? 'secondary' : 'primary'}
        accessibilityLabel={t('waterCard.addGlassLabel')}
        onPress={() => run(addGlass)}
      />
      {glasses > 0 ? (
        <Button
          label={t('waterCard.undo')}
          variant="text"
          accessibilityLabel={t('waterCard.undoLabel', { glasses: glasses - 1, count: goal })}
          onPress={() => run(undoGlass)}
        />
      ) : null}
      <FormError message={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.twoHalf,
    padding: Spacing.gutter,
    borderRadius: Radius.large,
    marginTop: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  settings: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  glasses: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
