import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Card } from '@/components/card';
import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** The icon in a marigold circle that starts each settings card. */
function IconCircle({ icon }: { icon: IconName }) {
  const theme = useTheme();
  return (
    <View style={[styles.iconCircle, { backgroundColor: theme.tintSoft }]}>
      <Icon name={icon} size={20} color={theme.onTintSoft} />
    </View>
  );
}

/** A settings card: an icon, a heading, an optional action on the right, then its content. */
export function SettingsSection({
  icon,
  title,
  action,
  children,
}: {
  icon: IconName;
  title: string;
  /** Shown at the right of the heading. */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card style={styles.card}>
      <View style={styles.titleRow}>
        <IconCircle icon={icon} />
        <ThemedText type="section" accessibilityRole="header" style={styles.flex}>
          {title}
        </ThemedText>
        {action}
      </View>
      {children}
    </Card>
  );
}

/** A card that opens another settings page: icon, title, what it's set to now, and an arrow. */
export function SettingsLink({
  icon,
  title,
  detail,
  accessibilityHint,
  onPress,
}: {
  icon: IconName;
  title: string;
  detail?: string;
  accessibilityHint?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
      accessibilityHint={accessibilityHint}
      style={styles.link}>
      <IconCircle icon={icon} />
      <View style={styles.text}>
        <ThemedText type="item">{title}</ThemedText>
        {detail ? (
          <ThemedText type="small" themeColor="textSecondary">
            {detail}
          </ThemedText>
        ) : null}
      </View>
      <Icon name="chevron" size={22} color={theme.textSecondary} />
    </Card>
  );
}

/**
 * One row inside a settings card: a name on the left and what it is set to now on the
 * right, with an arrow. Tapping it opens the choices. With large text the value moves
 * under the name instead of squeezing it.
 */
export function ValueRow({
  label,
  value,
  accessibilityHint,
  onPress,
}: {
  label: string;
  value: string;
  accessibilityHint?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.valueRow, pressed && styles.dimmed]}>
      <View style={styles.valueText}>
        <ThemedText type="item" style={styles.valueLabel}>
          {label}
        </ThemedText>
        <ThemedText type="defaultBold" themeColor="tint" style={styles.value}>
          {value}
        </ThemedText>
      </View>
      <Icon name="chevron" size={22} color={theme.textSecondary} />
    </Pressable>
  );
}

/** A setting that is on or off, with a line saying what it does. */
export function SwitchRow({
  label,
  detail,
  value,
  disabled = false,
  onChange,
}: {
  label: string;
  detail: string;
  value: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  const theme = useTheme();

  return (
    <View style={[styles.switchRow, disabled && styles.dimmed]}>
      <View style={styles.flex}>
        <ThemedText type="item">{label}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {detail}
        </ThemedText>
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ false: theme.borderStrong, true: theme.primary }}
        thumbColor={theme.surface}
        ios_backgroundColor={theme.borderStrong}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 56,
    paddingVertical: Spacing.one,
  },
  valueText: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: Spacing.two,
  },
  valueLabel: {
    flexGrow: 1,
  },
  value: {
    flexShrink: 1,
  },
  card: {
    padding: Spacing.gutter,
    gap: Spacing.three,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: 72,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  dimmed: {
    opacity: 0.5,
  },
});
