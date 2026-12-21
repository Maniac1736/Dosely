import { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { SunGlow } from '@/components/illustrations';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { usePreferences } from '@/data/preferences';
import { useTheme } from '@/hooks/use-theme';

type Page = { key: 'reminders' | 'family' | 'prescriptions' | 'history'; icon: IconName; badge: IconName };

// The words are in "intro.<key>.title" and "intro.<key>.line".
const PAGES: Page[] = [
  { key: 'reminders', icon: 'bell', badge: 'check' },
  { key: 'family', icon: 'family', badge: 'checkCircle' },
  { key: 'prescriptions', icon: 'camera', badge: 'pill' },
  { key: 'history', icon: 'history', badge: 'doctor' },
];

/**
 * The intro: four swipeable pages, shown before logging in on first launch and again
 * from Settings. Finishing or skipping it saves a "seen" flag on the device; the root
 * layout then shows Log in (or goes back, if it was opened from Settings).
 */
export default function IntroScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const { setIntroSeen } = usePreferences();
  const scroller = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(0);
  const last = index === PAGES.length - 1;

  const finish = () => setIntroSeen(true);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const page = Math.round(e.nativeEvent.contentOffset.x / width);
    if (page !== index && page >= 0 && page < PAGES.length) setIndex(page);
  };

  const goTo = (page: number) => {
    scroller.current?.scrollTo({ x: page * width, animated: true });
    setIndex(page);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]}>
      <View style={styles.topBar}>
        {!last ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('intro.skipLabel')}
            onPress={finish}
            hitSlop={8}
            style={({ pressed }) => [styles.skip, pressed && styles.pressed]}>
            <ThemedText type="button" themeColor="tint">
              {t('intro.skip')}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.pages}>
        {PAGES.map((page, i) => (
          <View
            key={page.key}
            style={[styles.page, { width }]}
            accessible
            accessibilityLabel={t('intro.pageLabel', {
              title: t(`intro.${page.key}.title`),
              line: t(`intro.${page.key}.line`),
              page: i + 1,
              count: PAGES.length,
            })}>
            <Illustration icon={page.icon} badge={page.badge} />
            <View style={styles.words}>
              <ThemedText type="title" style={styles.center}>
                {t(`intro.${page.key}.title`)}
              </ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.center}>
                {t(`intro.${page.key}.line`)}
              </ThemedText>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.bottom}>
        <View style={styles.dots} accessibilityLabel={t('intro.pageOf', { page: index + 1, count: PAGES.length })}>
          {PAGES.map((page, i) => (
            <Pressable
              key={page.key}
              accessibilityRole="button"
              accessibilityLabel={t('intro.goToPage', { page: i + 1 })}
              onPress={() => goTo(i)}
              style={styles.dotTarget}>
              <View
                style={[
                  styles.dot,
                  i === index
                    ? [styles.dotActive, { backgroundColor: theme.primary }]
                    : { backgroundColor: theme.borderStrong },
                ]}
              />
            </Pressable>
          ))}
        </View>
        <Button
          label={last ? t('intro.getStarted') : t('intro.next')}
          onPress={last ? finish : () => goTo(index + 1)}
        />
      </View>
    </SafeAreaView>
  );
}

const SUN = 240;
const BADGE = 60;

/**
 * The page's icon in a marigold sun with its soft glows, and a second icon as an ink
 * badge on the sun's lower edge.
 */
function Illustration({ icon, badge }: { icon: IconName; badge: IconName }) {
  const theme = useTheme();

  return (
    <View style={styles.illustration} importantForAccessibility="no-hide-descendants">
      <SunGlow size={SUN} style={StyleSheet.absoluteFill} />
      <Icon name={icon} size={52} color={theme.onPrimary} />
      <View
        style={[styles.badge, { backgroundColor: theme.ink, borderColor: theme.background }]}>
        <Icon name={badge} size={28} color={theme.onInk} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    minHeight: MinTapTarget,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.three,
  },
  skip: {
    minHeight: MinTapTarget,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  pages: {
    flex: 1,
  },
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
    paddingHorizontal: Spacing.gutter,
  },
  words: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
    maxWidth: 480,
  },
  illustration: {
    width: SUN,
    height: SUN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    left: SUN / 2 + 14,
    top: SUN / 2 + 14,
    width: BADGE,
    height: BADGE,
    borderRadius: Radius.pill,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.four,
    paddingHorizontal: Spacing.gutter,
    paddingBottom: Spacing.four,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  dotTarget: {
    minWidth: MinTapTarget,
    minHeight: MinTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: Radius.pill,
  },
  dotActive: {
    width: 32,
  },
});
