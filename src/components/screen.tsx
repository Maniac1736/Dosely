import { router } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useResolvedScheme, useTheme } from '@/hooks/use-theme';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';

import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';

type Href = Parameters<typeof router.replace>[0];

/** How far a card in `overlap` reaches up into the header. */
const OVERLAP = 44;

type ScreenProps = PropsWithChildren<{
  title: string;
  /** Rendered in place of the plain title, e.g. a greeting with a progress ring. */
  titleNode?: ReactNode;
  /** A small line above the title, e.g. today's date. */
  kicker?: string;
  subtitle?: string;
  /** More content inside the header, under the title, e.g. an alert strip. */
  header?: ReactNode;
  /** Content under the header that stays at the top while scrolling, e.g. a search box. */
  sticky?: ReactNode;
  /** A card that overlaps the bottom of the header, e.g. "needs action" on Today. */
  overlap?: ReactNode;
  /**
   * Shows a back button. Calls `onPress` if given; otherwise goes back, or to
   * `fallbackHref` if there is no history.
   */
  back?: { label: string; fallbackHref?: Href; onPress?: () => void };
  /** A small action at the top right, next to the title, e.g. an Invite button. */
  headerRight?: ReactNode;
}>;

/**
 * Page layout shared by every screen: the header (a marigold band in light mode, a dark
 * card with a marigold ring in dark mode) and a scrolling, centred column under it.
 */
export function Screen({
  title,
  titleNode,
  kicker,
  subtitle,
  header,
  sticky,
  overlap,
  back,
  headerRight,
  children,
}: ScreenProps) {
  const theme = useTheme();
  const dark = useResolvedScheme() === 'dark';
  const insets = useSafeAreaInsets();
  const tabInset = useTabBarInset();

  const goBack = () => {
    if (!back) return;
    if (back.onPress) back.onPress();
    else if (router.canGoBack()) router.back();
    else if (back.fallbackHref) router.replace(back.fallbackHref);
  };

  const band = (
    <View
      style={[
        dark ? styles.headerCard : styles.headerBand,
        {
          backgroundColor: theme.header,
          borderColor: theme.headerBorder,
          paddingBottom: (dark ? Spacing.gutter : Spacing.four) + (overlap ? OVERLAP : 0),
        },
      ]}>
      <View style={styles.headerColumn}>
        {back ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Back to ${back.label}`}
            onPress={goBack}
            hitSlop={8}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
            <ThemedText type="item" themeColor="onHeader">
              ‹ {back.label}
            </ThemedText>
          </Pressable>
        ) : null}
        {kicker ? (
          <ThemedText type="small" themeColor="onHeaderMuted">
            {kicker}
          </ThemedText>
        ) : null}
        <View style={styles.titleRow}>
          <View style={styles.titleText}>
            {titleNode ?? (
              <ThemedText type="title" themeColor="headerAccent" accessibilityRole="header">
                {title}
              </ThemedText>
            )}
          </View>
          {headerRight}
        </View>
        {subtitle ? <ThemedText themeColor="onHeaderMuted">{subtitle}</ThemedText> : null}
        {header}
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Behind the status bar: the band's colour in light mode, so it reaches the top. */}
      <View style={{ height: insets.top, backgroundColor: dark ? theme.background : theme.header }} />
      <ScrollView
        style={styles.scroll}
        stickyHeaderIndices={sticky ? [1] : undefined}
        contentContainerStyle={{
          paddingBottom: (tabInset || insets.bottom) + Spacing.five,
        }}
        keyboardShouldPersistTaps="handled">
        {band}
        {sticky ? (
          <View style={[styles.sticky, { backgroundColor: theme.background }]}>
            <View style={styles.stickyColumn}>{sticky}</View>
          </View>
        ) : null}
        <View
          style={[
            styles.column,
            overlap ? { marginTop: -OVERLAP } : sticky ? styles.afterSticky : styles.afterHeader,
          ]}>
          {overlap}
          {children}
        </View>
      </ScrollView>
    </View>
  );
}

/** A round icon button for the header, e.g. Settings on Profile. */
export function HeaderIconButton({
  icon,
  accessibilityLabel,
  accessibilityHint,
  onPress,
}: {
  icon: IconName;
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: theme.headerButton },
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={24} color={theme.headerButtonIcon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  headerBand: {
    paddingTop: Spacing.three,
    paddingHorizontal: Spacing.gutter,
    borderBottomLeftRadius: Radius.header,
    borderBottomRightRadius: Radius.header,
  },
  headerCard: {
    marginHorizontal: Spacing.three,
    marginTop: Spacing.two,
    paddingTop: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.tabBar,
    borderWidth: 1.5,
  },
  headerColumn: {
    width: '100%',
    maxWidth: MaxContentWidth - 2 * Spacing.gutter,
    alignSelf: 'center',
    gap: Spacing.one,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
  },
  titleText: {
    flex: 1,
  },
  backButton: {
    minHeight: MinTapTarget,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingRight: Spacing.three,
  },
  pressed: {
    opacity: 0.6,
  },
  sticky: {
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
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
  afterHeader: {
    marginTop: Spacing.four,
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
