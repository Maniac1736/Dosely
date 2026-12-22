import {
  TabList,
  TabSlot,
  TabTrigger,
  Tabs,
  type TabListProps,
  type TabTriggerSlotProps,
} from 'expo-router/ui';
import { useEffect, useState, type ComponentProps } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import {
  MaxContentWidth,
  Radius,
  Spacing,
  TabBarHeight,
  TabBarMargin,
} from '@/constants/theme';
import { TabBarInsetContext } from '@/hooks/use-tab-bar-inset';
import { useShadows, useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';

/**
 * The four main tabs, with a floating white tab bar (navy in dark mode) on every platform:
 * 16 px from the screen edges and above the phone's navigation bar. The active tab has a
 * marigold pill behind its icon. Screens leave room for the bar through TabBarInsetContext.
 */
export default function AppTabs() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const bottom = insets.bottom + TabBarMargin;

  return (
    <TabBarInsetContext value={TabBarHeight + bottom}>
      <Tabs style={styles.root}>
        <TabSlot style={styles.slot} />
        <TabList asChild>
          <TabBar bottom={bottom} hidden={keyboardOpen}>
            <TabTrigger name="index" href="/" asChild>
              <TabButton icon="today">{t('tabs.today')}</TabButton>
            </TabTrigger>
            <TabTrigger name="family" href="/family" asChild>
              <TabButton icon="family">{t('tabs.family')}</TabButton>
            </TabTrigger>
            <TabTrigger name="history" href="/history" asChild>
              <TabButton icon="history">{t('tabs.history')}</TabButton>
            </TabTrigger>
            <TabTrigger name="profile" href="/profile" asChild>
              <TabButton icon="profile">{t('tabs.profile')}</TabButton>
            </TabTrigger>
          </TabBar>
        </TabList>
      </Tabs>
    </TabBarInsetContext>
  );
}

/** True while the on-screen keyboard is up, so the bar doesn't ride on top of it. */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/**
 * The bar itself. TabTriggers must be direct children of <TabList> (via asChild here)
 * because expo-router reads them from the JSX tree to register the tab screens.
 */
function TabBar({
  children,
  style,
  bottom,
  hidden,
  ...props
}: TabListProps & { bottom: number; hidden: boolean }) {
  const theme = useTheme();
  const shadows = useShadows();

  return (
    <View
      {...props}
      pointerEvents="box-none"
      style={[styles.dock, { bottom }, hidden && styles.hidden, style]}>
      <View
        style={[
          styles.bar,
          { backgroundColor: theme.tabBar, boxShadow: shadows.tabBar },
        ]}>
        {children}
      </View>
    </View>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & { icon: IconName };

function TabButton({ children, isFocused, icon, ...props }: TabButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}>
      {/* Keyed by focus so the pill is drawn fresh when its tab becomes active: on Android,
          changing the background of a rounded view can drop the rounding and draw a square. */}
      <View
        key={isFocused ? 'active' : 'inactive'}
        style={[styles.pill, isFocused && { backgroundColor: theme.tabActive }]}>
        <Icon name={icon} size={22} color={isFocused ? theme.onTabActive : theme.tabInactive} />
      </View>
      <ThemedText
        type="tabLabel"
        numberOfLines={1}
        // Long labels such as French "Aujourd’hui" shrink a little on narrow phones at
        // larger text sizes rather than being cut off.
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        style={isFocused ? styles.activeLabel : null}
        themeColor={isFocused ? 'tabLabelActive' : 'tabInactive'}>
        {children}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  slot: {
    flex: 1,
  },
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: TabBarMargin,
  },
  hidden: {
    display: 'none',
  },
  bar: {
    width: '100%',
    maxWidth: MaxContentWidth,
    height: TabBarHeight,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.tabBar,
  },
  tabButton: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
  },
  pill: {
    width: 52,
    height: 30,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeLabel: {
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.7,
  },
});
