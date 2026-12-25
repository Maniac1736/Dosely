import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Radius, Spacing } from '@/constants/theme';
import type { PhotoSource } from '@/data/prescription-photo';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ThemedText } from './themed-text';

/**
 * "Take photo" and "Choose from gallery": soft marigold tiles with the icon in a marigold
 * circle. While a photo is being prepared they turn the neutral fill with muted text, not
 * a faded marigold (the line above them says what is happening).
 */
export function PhotoChoiceButtons({
  disabled,
  onChoose,
}: {
  disabled: boolean;
  onChoose: (source: PhotoSource) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const neutral = theme[useControlFill('backgroundElement')];
  const choices = [
    { source: 'camera', label: t('photos.take'), icon: 'camera' },
    { source: 'library', label: t('photos.choose'), icon: 'photo' },
  ] as const;

  return (
    <View style={styles.row}>
      {choices.map((choice) => (
        <Pressable
          key={choice.source}
          accessibilityRole="button"
          accessibilityLabel={choice.label}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={() => onChoose(choice.source)}
          style={({ pressed }) => [
            styles.choice,
            { backgroundColor: disabled ? neutral : theme.tintSoft },
            pressed && styles.pressed,
          ]}>
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: disabled ? theme.backgroundSelected : theme.primary },
            ]}>
            <Icon
              name={choice.icon}
              size={28}
              color={disabled ? theme.textSecondary : theme.onPrimary}
            />
          </View>
          <ThemedText
            type="item"
            themeColor={disabled ? 'textSecondary' : 'text'}
            style={styles.center}>
            {choice.label}
          </ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

export function PreparingPhoto() {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={styles.preparing} accessibilityLiveRegion="polite">
      <ActivityIndicator color={theme.tint} />
      <ThemedText themeColor="textSecondary">{t('photos.preparing')}</ThemedText>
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
    borderRadius: Radius.card,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: Radius.pill,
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
