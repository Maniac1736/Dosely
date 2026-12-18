import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import type { PhotoSource } from '@/data/prescription-photo';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ThemedText } from './themed-text';

/** "Take photo" and "Choose from gallery". */
export function PhotoChoiceButtons({
  disabled,
  onChoose,
}: {
  disabled: boolean;
  onChoose: (source: PhotoSource) => void;
}) {
  const theme = useTheme();
  const choices = [
    { source: 'camera', label: 'Take photo', icon: 'camera' },
    { source: 'library', label: 'Choose from gallery', icon: 'photo' },
  ] as const;

  return (
    <View style={styles.row}>
      {choices.map((choice) => (
        <Pressable
          key={choice.source}
          accessibilityRole="button"
          accessibilityLabel={choice.label}
          disabled={disabled}
          onPress={() => onChoose(choice.source)}
          style={({ pressed }) => [
            styles.choice,
            { backgroundColor: theme.tintSoft, borderColor: theme.primary },
            (pressed || disabled) && styles.pressed,
          ]}>
          <View style={[styles.iconCircle, { backgroundColor: theme.primary }]}>
            <Icon name={choice.icon} size={28} color={theme.onPrimary} />
          </View>
          <ThemedText type="item" themeColor="text" style={styles.center}>
            {choice.label}
          </ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

export function PreparingPhoto() {
  const theme = useTheme();
  return (
    <View style={styles.preparing} accessibilityLiveRegion="polite">
      <ActivityIndicator color={theme.tint} />
      <ThemedText themeColor="textSecondary">Preparing photo…</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  choice: {
    flex: 1,
    minHeight: 132,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  preparing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
