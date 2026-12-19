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

import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { usePreferences } from '@/data/preferences';
import { useTheme } from '@/hooks/use-theme';

type Page = { icon: IconName; badge: IconName; title: string; line: string };

const PAGES: Page[] = [
  {
    icon: 'bell',
    badge: 'check',
    title: 'Never miss a dose',
    line: 'Reminders you confirm with one tap.',
  },
  {
    icon: 'family',
    badge: 'checkCircle',
    title: 'Your family, together',
    line: 'See who has taken their medicines.',
  },
  {
    icon: 'camera',
    badge: 'pill',
    title: 'Every prescription, saved',
    line: 'Photos and courses in one place.',
  },
  {
    icon: 'history',
    badge: 'doctor',
    title: 'Remember what worked',
    line: 'A history of every illness and treatment.',
  },
];

/**
 * The intro: four swipeable pages, shown before logging in on first launch and again
 * from Settings. Finishing or skipping it saves a "seen" flag on the device; the root
 * layout then shows Log in (or goes back, if it was opened from Settings).
 */
export default function IntroScreen() {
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
            accessibilityLabel="Skip the intro"
            onPress={finish}
            hitSlop={8}
            style={({ pressed }) => [styles.skip, pressed && styles.pressed]}>
            <ThemedText type="button" themeColor="tint">
              Skip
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
            key={page.title}
            style={[styles.page, { width }]}
            accessible
            accessibilityLabel={`${page.title}. ${page.line} Page ${i + 1} of ${PAGES.length}.`}>
            <View
              style={[
                styles.panel,
                { backgroundColor: theme.header, borderColor: theme.headerBorder },
              ]}>
              <Illustration icon={page.icon} badge={page.badge} />
            </View>
            <View style={styles.words}>
              <ThemedText type="title" style={styles.center}>
                {page.title}
              </ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.center}>
                {page.line}
              </ThemedText>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.bottom}>
        <View style={styles.dots} accessibilityLabel={`Page ${index + 1} of ${PAGES.length}`}>
          {PAGES.map((page, i) => (
            <Pressable
              key={page.title}
              accessibilityRole="button"
              accessibilityLabel={`Go to page ${i + 1}`}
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
          label={last ? 'Get started' : 'Next'}
          onPress={last ? finish : () => goTo(index + 1)}
        />
      </View>
    </SafeAreaView>
  );
}

/**
 * A small medicine box sitting on the header panel: an ink (marigold in dark mode) lid
 * over one compartment holding the page's icon, with a second icon as a round badge.
 */
function Illustration({ icon, badge }: { icon: IconName; badge: IconName }) {
  const theme = useTheme();

  return (
    <View style={styles.illustration} importantForAccessibility="no-hide-descendants">
      <View
        style={[
          styles.box,
          { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        ]}>
        <View style={[styles.lid, { backgroundColor: theme.headerButton }]} />
        <View style={[styles.well, { backgroundColor: theme.tintSoft }]}>
          <Icon name={icon} size={80} color={theme.tint} />
        </View>
      </View>
      <View
        style={[
          styles.badge,
          {
            backgroundColor: theme.headerButton,
            borderColor: theme.header,
          },
        ]}>
        <Icon name={badge} size={32} color={theme.headerButtonIcon} />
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
    gap: Spacing.five,
    paddingHorizontal: Spacing.gutter,
  },
  panel: {
    width: '100%',
    maxWidth: 480,
    flexShrink: 1,
    minHeight: 280,
    borderRadius: Radius.header,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.five,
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
    width: 180,
    height: 180,
  },
  box: {
    width: 180,
    height: 180,
    borderRadius: Radius.box,
    borderWidth: 1,
    overflow: 'hidden',
  },
  lid: {
    height: 24,
  },
  well: {
    flex: 1,
    margin: Spacing.twoHalf,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    right: -16,
    bottom: -16,
    width: 64,
    height: 64,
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
    minWidth: MinTapTarget - 8,
    minHeight: MinTapTarget - 8,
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
