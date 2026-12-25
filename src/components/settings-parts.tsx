import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { ToggleRow } from '@/components/toggle-row';
import { ControlSizes, PersonColors, Radius, Spacing } from '@/constants/theme';
import { useResolvedScheme, useTheme } from '@/hooks/use-theme';

/** The icon in a marigold circle that starts each settings card. */
function IconCircle({ icon }: { icon: IconName }) {
  const theme = useTheme();
  return (
    <View style={[styles.iconCircle, { backgroundColor: theme.tintSoft }]}>
      <Icon name={icon} size={22} color={theme.onTintSoft} />
    </View>
  );
}

/**
 * A soft circle in one of the person colours, the size of an option card's icon, with the
 * icon in ink (light mode) or the light colour (dark mode). Each settings row has its own,
 * so the list is easy to scan.
 */
export function IconTile({ icon, hue }: { icon: IconName; hue: number }) {
  const palette = PersonColors[useResolvedScheme()];
  const { circle, onCircle } = palette[hue % palette.length];
  return (
    <View style={[styles.iconTile, { backgroundColor: circle }]}>
      <Icon name={icon} size={22} color={onCircle} />
    </View>
  );
}

/**
 * Rows of settings in one card, with a thin line between them, under an optional small
 * heading: the grouped list of Settings.
 */
export function SettingsGroup({ title, children }: { title?: string; children: ReactNode }) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.group}>
      {title ? (
        <ThemedText type="defaultBold" themeColor="textSecondary" accessibilityRole="header" style={styles.groupTitle}>
          {title}
        </ThemedText>
      ) : null}
      <Card style={styles.groupCard}>
        {rows.map((row, i) => (
          <View key={i}>
            {i > 0 ? <View style={[styles.divider, { backgroundColor: theme.border }]} /> : null}
            {row}
          </View>
        ))}
      </Card>
    </View>
  );
}

/**
 * One row of a settings group that opens something: a coloured icon tile, the name, what
 * it is set to now under it, and an arrow on the right. The whole row is the button.
 */
export function SettingsRow({
  icon,
  hue,
  title,
  detail,
  accessibilityHint,
  onPress,
}: {
  icon: IconName;
  hue: number;
  title: string;
  detail?: string;
  accessibilityHint?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <IconTile icon={icon} hue={hue} />
      <View style={styles.text}>
        <ThemedText type="item">{title}</ThemedText>
        {detail ? (
          <ThemedText type="small" themeColor="textSecondary">
            {detail}
          </ThemedText>
        ) : null}
      </View>
      <Icon name="chevron" size={22} color={theme.textSecondary} />
    </Pressable>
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

/** A setting that is on or off, with a line saying what it does (see ToggleRow). */
export function SwitchRow(props: {
  label: string;
  detail: string;
  value: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return <ToggleRow {...props} />;
}

const styles = StyleSheet.create({
  iconTile: {
    width: ControlSizes.optionIcon,
    height: ControlSizes.optionIcon,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  group: {
    gap: Spacing.two,
  },
  groupTitle: {
    paddingHorizontal: Spacing.two,
  },
  groupCard: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    gap: 0,
  },
  divider: {
    height: StyleSheet.hairlineWidth * 2,
    // Starts under the row's text, past the icon.
    marginLeft: ControlSizes.optionIcon + Spacing.twoHalf,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: ControlSizes.optionCard,
    paddingVertical: Spacing.twoHalf,
  },
  rowPressed: {
    opacity: 0.6,
  },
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
    width: ControlSizes.optionIcon,
    height: ControlSizes.optionIcon,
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
    minHeight: ControlSizes.optionCard,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  dimmed: {
    opacity: 0.5,
  },
});
