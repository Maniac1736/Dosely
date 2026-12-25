import { router } from 'expo-router';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewInstance,
  type ViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { MaxContentWidth, MinTapTarget, Radius, Spacing } from '@/constants/theme';
import {
  FieldFocusContext,
  KEYBOARD_HIDE,
  KEYBOARD_SHOW,
  keyboardTop,
  type FieldFocus,
} from '@/hooks/use-keyboard';
import { useNow } from '@/hooks/use-now';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { useTheme } from '@/hooks/use-theme';
import { useTimeOfDay } from '@/hooks/use-time-of-day';

import { Icon, type IconName } from './icon';
import { TimeOfDayArt } from './illustrations';
import { ThemedText } from './themed-text';

type Href = Parameters<typeof router.replace>[0];

const ScrollIntoViewContext = createContext<((view: ViewInstance | null) => void) | null>(null);

/**
 * Scrolls the page so a view inside it sits near the top, e.g. Today's water card when its
 * reminder is tapped. Null outside a Screen.
 */
export function useScrollIntoView(): ((view: ViewInstance | null) => void) | null {
  return use(ScrollIntoViewContext);
}

type ScreenProps = PropsWithChildren<{
  title: string;
  /** Rendered in place of the plain title, e.g. an avatar with a name. */
  titleNode?: ReactNode;
  /** A small line above the title, e.g. "Good morning," or the family's name. */
  kicker?: string;
  /** The title at 36 instead of 28, e.g. your name on Today. */
  large?: boolean;
  subtitle?: string;
  /**
   * Takes the place of the header (all but the back button) and the corner art, e.g.
   * Today's sky card. The title is then only for the hero to show.
   */
  hero?: ReactNode;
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
 *
 * With the keyboard open: the page shrinks to the space above it, the sticky footer hides
 * until it closes (so it never covers a field), and the field with focus scrolls into view
 * with room for the button under it. Tapping outside a field, or dragging the page, closes
 * the keyboard.
 */
export function Screen({
  title,
  titleNode,
  kicker,
  large = false,
  subtitle,
  hero,
  header,
  sticky,
  sun = 'right',
  back,
  headerRight,
  footer,
  children,
}: ScreenProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tabInset = useTabBarInset();
  const partOfDay = useTimeOfDay(useNow());
  // Smaller on screens you open from somewhere else, so the title keeps the stage. On the
  // left it sits further into the corner, so the kicker and title cross only its pale glow.
  const sunSize = back ? 180 : sun === 'left' ? 210 : 250;
  // Without a back button the title sits level with the sun or moon: keep its text clear
  // of the art so nothing reads over it.
  const clearArt =
    !back && !headerRight && !titleNode && sun === 'right' ? { paddingRight: sunSize * 0.5 } : null;

  const rootRef = useRef<ViewInstance>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const keyboard = useKeyboardRoom(rootRef, scrollRef);
  const { scrollBy } = keyboard;
  const scrollIntoView = useCallback(
    (view: ViewInstance | null) => {
      view?.measureInWindow((_x, y) => {
        if (Number.isFinite(y)) scrollBy(y - ROOM_ABOVE_FIELD);
      });
    },
    [scrollBy]
  );

  const goBack = () => {
    if (!back) return;
    if (back.onPress) back.onPress();
    else if (router.canGoBack()) router.back();
    else if (back.fallbackHref) router.replace(back.fallbackHref);
  };

  const backButton = back ? (
    <Pressable
      accessibilityRole="button"
      // A plain "Back" stays "Back", not "Back to Back".
      accessibilityLabel={
        back.label === t('common.back') ? back.label : t('screen.backTo', { label: back.label })
      }
      onPress={goBack}
      style={({ pressed }) => [
        styles.backButton,
        { backgroundColor: theme.backgroundElement },
        pressed && styles.pressed,
      ]}>
      <Icon name="back" size={20} color={theme.text} />
      <ThemedText type="buttonMedium">{back.label}</ThemedText>
    </Pressable>
  ) : null;

  return (
    <View
      ref={rootRef}
      onLayout={keyboard.measureRoot}
      style={[styles.root, { backgroundColor: theme.background }]}>
      {hero ? null : (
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
      )}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        keyboardVerticalOffset={keyboard.rootOffset}
        style={styles.flex}>
        <ScrollView
          ref={scrollRef}
          onScroll={keyboard.onScroll}
          scrollEventThrottle={32}
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          style={[styles.scroll, { marginTop: insets.top }]}
          stickyHeaderIndices={sticky ? [1] : undefined}
          contentContainerStyle={{
            paddingBottom: footer ? Spacing.four : (tabInset || insets.bottom) + Spacing.five,
          }}
          keyboardShouldPersistTaps="handled">
          <View style={[styles.header, hero ? styles.heroHeader : null]}>
            {hero ? (
              <View style={styles.headerColumn}>
                {backButton}
                {hero}
                {header}
              </View>
            ) : (
            <View style={styles.headerColumn}>
              {backButton}
              <View style={[styles.titleRow, clearArt]}>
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
              {subtitle ? (
                <ThemedText themeColor="textSecondary" style={clearArt}>
                  {subtitle}
                </ThemedText>
              ) : null}
              {header}
            </View>
            )}
          </View>
          {sticky ? (
            <View style={[styles.sticky, { backgroundColor: theme.background }]}>
              <View style={styles.stickyColumn}>{sticky}</View>
            </View>
          ) : null}
          <FieldFocusContext value={keyboard.fieldFocus}>
            <ScrollIntoViewContext value={scrollIntoView}>
              <View style={[styles.column, sticky ? styles.afterSticky : null]}>{children}</View>
            </ScrollIntoViewContext>
          </FieldFocusContext>
        </ScrollView>
        {footer && !keyboard.shown ? (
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
      </KeyboardAvoidingView>
    </View>
  );
}

/** Space kept under a field with focus, for the button that goes with it (e.g. Add). */
const ROOM_BELOW_FIELD = 88;
/** Space kept above it, so it never goes under the top of the screen. */
const ROOM_ABOVE_FIELD = 96;

/**
 * The page's side of keyboard handling: whether the keyboard is open, and scrolling the
 * field with focus (told by TextField through FieldFocusContext) above it, both when the
 * keyboard opens and when focus moves to another field while it is open.
 */
function useKeyboardRoom(
  rootRef: RefObject<ViewInstance | null>,
  scrollRef: RefObject<ScrollViewInstance | null>
) {
  const scrollY = useRef(0);
  const top = useRef<number | null>(null);
  const focusedHere = useRef(false);
  const [shown, setShown] = useState(false);
  // KeyboardAvoidingView measures against its parent; a page sheet on iOS starts lower on
  // the screen than that, so it is told how much lower.
  const [rootOffset, setRootOffset] = useState(0);

  const measureRoot = () => {
    rootRef.current?.measureInWindow((_x, y) => {
      if (Number.isFinite(y)) setRootOffset(Math.max(0, Math.round(y)));
    });
  };

  const reveal = useCallback(() => {
    const keyboardAt = top.current;
    const input = TextInput.State.currentlyFocusedInput();
    if (keyboardAt === null || !input || !focusedHere.current) return;
    // After the page has shrunk to the space above the keyboard.
    setTimeout(() => {
      input.measureInWindow((_x, y, _w, height) => {
        const below = y + height + ROOM_BELOW_FIELD - (keyboardAt - Spacing.three);
        const above = ROOM_ABOVE_FIELD - y;
        const by = below > 0 ? Math.min(below, y - ROOM_ABOVE_FIELD) : above > 0 ? -above : 0;
        if (by === 0) return;
        scrollRef.current?.scrollTo({ y: Math.max(0, scrollY.current + by), animated: true });
      });
    }, 120);
  }, [scrollRef]);

  useEffect(() => {
    const show = Keyboard.addListener(KEYBOARD_SHOW, (event) => {
      top.current = keyboardTop(event);
      setShown(true);
      reveal();
    });
    // iOS also reports a size change (e.g. the suggestions bar appearing).
    const change =
      Platform.OS === 'ios'
        ? Keyboard.addListener('keyboardDidChangeFrame', (event) => {
            if (top.current !== null) top.current = keyboardTop(event);
          })
        : null;
    const hide = Keyboard.addListener(KEYBOARD_HIDE, () => {
      top.current = null;
      setShown(false);
    });
    return () => {
      show.remove();
      change?.remove();
      hide.remove();
    };
  }, [reveal]);

  const fieldFocus = useMemo<FieldFocus>(
    () => ({
      focused: () => {
        focusedHere.current = true;
        reveal();
      },
      blurred: () => {
        focusedHere.current = false;
      },
    }),
    [reveal]
  );

  const scrollBy = useCallback(
    (by: number) => {
      if (Math.abs(by) < 1) return;
      scrollRef.current?.scrollTo({ y: Math.max(0, scrollY.current + by), animated: true });
    },
    [scrollRef]
  );

  return {
    measureRoot,
    rootOffset,
    shown,
    fieldFocus,
    scrollBy,
    onScroll: (event: { nativeEvent: { contentOffset: { y: number } } }) => {
      scrollY.current = event.nativeEvent.contentOffset.y;
    },
  };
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
  flex: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  header: {
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    paddingHorizontal: Spacing.gutter,
  },
  heroHeader: {
    paddingTop: Spacing.two,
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
    paddingRight: Spacing.three,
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
