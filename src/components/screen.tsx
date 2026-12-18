import { router } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MaxContentWidth, MinTapTarget, Spacing, TabBarHeight, TabBarMargin } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

type Href = Parameters<typeof router.replace>[0];

type ScreenProps = PropsWithChildren<{
  title: string;
  /** Rendered in place of the plain title, e.g. a name with a status mark. */
  titleNode?: ReactNode;
  subtitle?: string;
  /** Content shown under the title that should not scroll away, e.g. a search box. */
  header?: ReactNode;
  /**
   * Shows a large back button. Calls `onPress` if given; otherwise goes back, or to
   * `fallbackHref` if there is no history.
   */
  back?: { label: string; fallbackHref?: Href; onPress?: () => void };
  /** A small action at the top right, next to the title, e.g. an Invite button. */
  headerRight?: ReactNode;
}>;

/** Page layout shared by every screen: a large title and a scrolling, centred column. */
export function Screen({
  title,
  titleNode,
  subtitle,
  header,
  back,
  headerRight,
  children,
}: ScreenProps) {
  const theme = useTheme();

  const goBack = () => {
    if (!back) return;
    if (back.onPress) back.onPress();
    else if (router.canGoBack()) router.back();
    else if (back.fallbackHref) router.replace(back.fallbackHref);
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.column}>
        <View style={[styles.header, back && styles.headerWithBack]}>
          {back ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Back to ${back.label}`}
              onPress={goBack}
              hitSlop={8}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
              <ThemedText type="button" themeColor="tint">
                ‹ {back.label}
              </ThemedText>
            </Pressable>
          ) : null}
          <View style={styles.titleRow}>
            <View style={styles.titleText}>
              {titleNode ?? (
                <ThemedText type="title" accessibilityRole="header">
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
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled">
        <View style={styles.column}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
  },
  header: {
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
    gap: Spacing.two,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  titleText: {
    flex: 1,
  },
  headerWithBack: {
    paddingTop: Spacing.two,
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: TabBarHeight + TabBarMargin + Spacing.five,
  },
});
