import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ThemedText } from './themed-text';

/**
 * A soft amber box with a small "Please check" label around a field that was read from a
 * prescription photo but needs the person's eye: the reader was unsure, or could not read
 * it. The box is always there (only its look changes), so a text field inside keeps its
 * focus when the label goes away as the person types.
 */
export function PleaseCheck({ active, children }: { active: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={[styles.box, active && { backgroundColor: theme.warningSoft, ...styles.active }]}>
      {active ? (
        <View style={styles.label} accessible accessibilityLabel={t('pleaseCheck.label')}>
          <Icon name="warning" size={16} color={theme.warning} />
          <ThemedText type="smallBold" themeColor="warningText">
            {t('pleaseCheck.title')}
          </ThemedText>
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** "I've checked this against my prescription", a big tick box. */
export function CheckedAgainstPrescription({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const label = t('pleaseCheck.checked');
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={({ pressed }) => [styles.checkRow, pressed && styles.pressed]}>
      <View
        style={[
          styles.tick,
          { borderColor: checked ? theme.primary : theme.borderStrong },
          checked && { backgroundColor: theme.primary },
        ]}>
        {checked ? <Icon name="check" size={20} color={theme.onPrimary} /> : null}
      </View>
      <ThemedText type="defaultBold" style={styles.flex}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: Spacing.two,
    marginHorizontal: -Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.medium,
  },
  active: {
    paddingVertical: Spacing.two,
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: MinTapTarget,
    paddingTop: Spacing.one,
  },
  tick: {
    width: 30,
    height: 30,
    borderRadius: Radius.small - 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
