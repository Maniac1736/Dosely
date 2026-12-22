import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ThemedText } from './themed-text';

export type Option<T extends string> = {
  value: T;
  label: string;
  /** A second, smaller line, e.g. what the option does. */
  detail?: string;
  /** The option's own language (e.g. "hi" for हिन्दी), so screen readers say it right. */
  language?: string;
};

/**
 * A list of big tappable rows with a round tick on the chosen one, for choosing one of a
 * few: the language, the theme, the text size. Each row is at least 64 points high and
 * its text wraps, so long words and large text never get cut off.
 */
export function OptionList<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  /** Read out for the whole group, e.g. "Language". */
  label: string;
  options: Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];

  return (
    <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={option.detail ? `${option.label}. ${option.detail}` : option.label}
            accessibilityLanguage={option.language}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.row,
              {
                backgroundColor: selected ? theme.tintSoft : fill,
                borderColor: selected ? theme.primary : 'transparent',
              },
              pressed && styles.pressed,
            ]}>
            <View style={styles.text}>
              <ThemedText type="item" themeColor={selected ? 'onTintSoft' : 'text'}>
                {option.label}
              </ThemedText>
              {option.detail ? (
                <ThemedText type="small" themeColor={selected ? 'onTintSoft' : 'textSecondary'}>
                  {option.detail}
                </ThemedText>
              ) : null}
            </View>
            <View
              style={[
                styles.radio,
                { borderColor: selected ? theme.primary : theme.borderStrong },
                selected && { backgroundColor: theme.primary },
              ]}>
              {selected ? <Icon name="check" size={16} color={theme.onPrimary} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 64,
    paddingVertical: Spacing.twoHalf,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.card,
    borderWidth: 2,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  radio: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
