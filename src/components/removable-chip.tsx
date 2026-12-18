import { Pressable, StyleSheet, View } from 'react-native';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ThemedText } from './themed-text';

type RemovableChipProps = {
  label: string;
  /** Smaller second line, e.g. why a medicine was flagged. */
  detail?: string;
  onRemove: () => void;
};

/** A row with a label and a large × button to remove it. */
export function RemovableChip({ label, detail, onRemove }: RemovableChipProps) {
  const theme = useTheme();

  return (
    <View style={[styles.chip, { backgroundColor: theme.backgroundSelected }]}>
      <View style={styles.text}>
        <ThemedText type="defaultBold">{label}</ThemedText>
        {detail ? (
          <ThemedText type="small" themeColor="textSecondary">
            {detail}
          </ThemedText>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${label}`}
        onPress={onRemove}
        hitSlop={4}
        style={({ pressed }) => [styles.remove, pressed && styles.pressed]}>
        <Icon name="close" size={26} color={theme.danger} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingLeft: Spacing.three,
    borderRadius: Radius.medium,
    minHeight: MinTapTarget,
  },
  text: {
    flex: 1,
    paddingVertical: Spacing.two,
  },
  remove: {
    width: MinTapTarget,
    height: MinTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
