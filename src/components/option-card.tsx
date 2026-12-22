import { createContext, use, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ControlSizes, Radius, Spacing } from '@/constants/theme';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';

/** Lets the cards of one group grow to the tallest card's height. */
type GroupHeight = { height: number; report: (height: number) => void };
const GroupHeightContext = createContext<GroupHeight | null>(null);

/**
 * A group of option cards where exactly one is chosen, e.g. Every day / Only when needed /
 * Custom. Every card in the group is as tall as the tallest one.
 */
export function OptionCardGroup({ label, children }: { label: string; children: ReactNode }) {
  const [height, setHeight] = useState(0);
  const report = (h: number) => setHeight((current) => (h > current + 0.5 ? h : current));
  return (
    <GroupHeightContext value={{ height, report }}>
      <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {children}
      </View>
    </GroupHeightContext>
  );
}

/**
 * A big tappable choice: an icon in a soft circle on the left, a title (17/800) and a
 * one-line description (14/600), and a filled tick on the right when chosen. Chosen: a
 * 2 px marigold border on a soft marigold tint. Not chosen: a soft fill and no border
 * (the border is there but clear, so choosing never shifts the layout).
 */
export function OptionCard({
  icon,
  title,
  detail,
  selected,
  language,
  onPress,
}: {
  icon?: IconName;
  title: string;
  detail?: string;
  selected: boolean;
  /** The option's own language (e.g. "hi" for हिन्दी), so screen readers say it right. */
  language?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];
  const group = use(GroupHeightContext);

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      accessibilityState={{ selected, checked: selected }}
      accessibilityLanguage={language}
      onPress={onPress}
      onLayout={group ? (e) => group.report(e.nativeEvent.layout.height) : undefined}
      style={({ pressed }) => [
        styles.card,
        group && group.height > 0 ? { minHeight: Math.max(ControlSizes.optionCard, group.height) } : null,
        {
          backgroundColor: selected ? theme.tintSoft : fill,
          borderColor: selected ? theme.primary : 'transparent',
        },
        pressed && styles.pressed,
      ]}>
      {icon ? (
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: selected ? theme.primary : theme.tintSoft },
          ]}>
          <Icon name={icon} size={22} color={selected ? theme.onPrimary : theme.onTintSoft} />
        </View>
      ) : null}
      <View style={styles.text}>
        <ThemedText type="item" themeColor={selected ? 'onTintSoft' : 'text'}>
          {title}
        </ThemedText>
        {detail ? (
          <ThemedText type="detail" themeColor={selected ? 'onTintSoft' : 'textSecondary'}>
            {detail}
          </ThemedText>
        ) : null}
      </View>
      <View style={[styles.tick, selected && { backgroundColor: theme.primary }]}>
        {selected ? <Icon name="check" size={18} color={theme.onPrimary} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.twoHalf,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: ControlSizes.optionCard,
    paddingVertical: Spacing.twoHalf,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.option,
    borderWidth: 2,
  },
  iconCircle: {
    width: ControlSizes.optionIcon,
    height: ControlSizes.optionIcon,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  tick: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
});
