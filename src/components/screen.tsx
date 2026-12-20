import { router } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { useTheme } from '@/hooks/use-theme';
import { useTimeOfDay } from '@/hooks/use-time-of-day';

import { Icon, type IconName } from './icon';
import { TimeOfDayArt } from './illustrations';
import { ThemedText } from './themed-text';

type Href = Parameters<typeof router.replace>[0];

type ScreenProps = PropsWithChildren<{
  title: string;
  /** Rendered in place of the plain title, e.g. an avatar with a name. */
  titleNode?: ReactNode;
  /** A small line above the title, e.g. "Good morning," or the family's name. */
  kicker?: string;
  /** The title at 36 instead of 28, e.g. your name on Today. */
  large?: boolean;
  subtitle?: string;
  /** More content inside the header, under the title, e.g. progress or an alert strip. */
  header?: ReactNode;
  /** Content under the header that stays at the top while scrolling, e.g. a search box. */
  sticky?: ReactNode;
  /** Which top corner the sun (or moon) sits in. */
  sun?: 'right' | 'left';
  /**
   * Shows a back button. Calls `onPress` if given; otherwise goes back, or to
   * `fallbackHref` if there is no history.
   */
  back?: { label: string; fallbackHref?: Href; onPress?: () => void };
  /** A small action at the top right, next to the title, e.g. an Invite button. */
  headerRight?: ReactNode;
  /**
   * Stays at the bottom of the screen while the page scrolls, e.g. the marigold Next
   * button of a form with steps.
   */
  footer?: ReactNode;
}>;

/**
 * Page layout shared by every screen: a white page with the sky for the time of day (sun
 * or moon, see TimeOfDayArt) peeking in from a top corner, a header (back button, kicker,
 * title, extras) and a scrolling, centred column under it. The art stays put while the
 * page scrolls over it, and changes on the minute and when the app comes back.
 */
export function Screen({
  title,
  titleNode,
  kicker,
  large = false,
  subtitle,
  header,
  sticky,
  sun = 'right',
  back,
  headerRight,
  footer,
  children,
}: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tabInset = useTabBarInset();
  const partOfDay = useTimeOfDay(useNow());
  // Smaller on screens you open from somewhere else, so the title keeps the stage. On the
  // left it sits further into the corner, so the kicker and title cross only its pale glow.
  const sunSize = back ? 180 : sun === 'left' ? 210 : 250;

  const goBack = () => {
    if (!back) return;
    if (back.onPress) back.onPress();
    else if (router.canGoBack()) router.back();
    else if (back.fallbackHref) router.replace(back.fallbackHref);
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <TimeOfDayArt
        part={partOfDay}
        size={sunSize}
        style={[
          styles.sun,
          sun === 'right'
            ? { top: insets.top - sunSize * 0.42, right: -sunSize * 0.3 }
            : { top: insets.top - sunSize * 0.66, left: -sunSize * 0.66 },
        ]}
      />
      <ScrollView
        style={[styles.scroll, { marginTop: insets.top }]}
        stickyHeaderIndices={sticky ? [1] : undefined}
        contentContainerStyle={{
          paddingBottom: footer ? Spacing.four : (tabInset || insets.bottom) + Spacing.five,
        }}
        keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.headerColumn}>
            {back ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Back to ${back.label}`}
                onPress={goBack}
                style={({ pressed }) => [
                  styles.backButton,
                  { backgroundColor: theme.backgroundElement },
                  pressed && styles.pressed,
                ]}>
                <Icon name="back" size={20} color={theme.text} />
                <ThemedText type="button">{back.label}</ThemedText>
              </Pressable>
            ) : null}
            <View style={styles.titleRow}>
              <View style={styles.titleText}>
                {kicker ? <ThemedText themeColor="textSecondary">{kicker}</ThemedText> : null}
                {titleNode ?? (
                  <ThemedText type={large ? 'display' : 'title'} accessibilityRole="header">
                    {title}
                  </ThemedText>
                )}
              </View>
              {headerRight}
            </View>
            {subtitle ? <ThemedText themeColor="textSecondary">{subtitle}</ThemedText> : null}
            {header}
          </View>
        </View>
        {sticky ? (
          <View style={[styles.sticky, { backgroundColor: theme.background }]}>
            <View style={styles.stickyColumn}>{sticky}</View>
          </View>
        ) : null}
        <View style={[styles.column, sticky ? styles.afterSticky : null]}>{children}</View>
      </ScrollView>
      {footer ? (
        <View
          style={[
            styles.footer,
            {
              backgroundColor: theme.background,
              borderTopColor: theme.border,
              paddingBottom: (tabInset || insets.bottom) + Spacing.three,
            },
          ]}>
          <View style={styles.footerColumn}>{footer}</View>
        </View>
      ) : null}
    </View>
  );
}

/**
 * A round 48 px icon button for the header, e.g. Settings on Profile (soft) or Add
 * prescription on Today (ink, with a white icon).
 */
export function HeaderIconButton({
  icon,
  accessibilityLabel,
  accessibilityHint,
  tone = 'soft',
  onPress,
}: {
  icon: IconName;
  accessibilityLabel: string;
  accessibilityHint?: string;
  tone?: 'soft' | 'ink';
  onPress: () => void;
}) {
  const theme = useTheme();
  const ink = tone === 'ink';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: ink ? theme.ink : theme.backgroundElement },
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={24} color={ink ? theme.onInk : theme.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  sun: {
    position: 'absolute',
  },
  scroll: {
    flex: 1,
  },
  header: {
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    paddingHorizontal: Spacing.gutter,
  },
  headerColumn: {
    width: '100%',
    maxWidth: MaxContentWidth - 2 * Spacing.gutter,
    alignSelf: 'center',
    gap: Spacing.twoHalf,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
  },
  titleText: {
    flex: 1,
    gap: Spacing.half,
  },
  backButton: {
    minHeight: MinTapTarget,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingLeft: Spacing.twoHalf,
    paddingRight: Spacing.three + 2,
    borderRadius: Radius.pill,
    marginBottom: Spacing.one,
  },
  pressed: {
    opacity: 0.6,
  },
  sticky: {
    paddingBottom: Spacing.twoHalf,
  },
  stickyColumn: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
  },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.gutter,
    gap: Spacing.three,
  },
  footer: {
    paddingTop: Spacing.three,
    paddingHorizontal: Spacing.gutter,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerColumn: {
    width: '100%',
    maxWidth: MaxContentWidth - 2 * Spacing.gutter,
    alignSelf: 'center',
    gap: Spacing.two,
  },
  afterSticky: {
    marginTop: Spacing.two,
  },
  iconButton: {
    width: MinTapTarget,
    height: MinTapTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
