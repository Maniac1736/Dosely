import type { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";

import { Card } from "@/components/card";
import { Icon, type IconName } from "@/components/icon";
import { ThemedText } from "@/components/themed-text";
import { MinTapTarget, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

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
  /** Shown at the right of the heading, e.g. a "More" button. */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card style={styles.card}>
      <View style={styles.titleRow}>
        <IconCircle icon={icon} />
        <ThemedText
          type="section"
          accessibilityRole="header"
          style={styles.flex}
        >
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
      style={styles.link}
    >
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

/** A round icon button for a card's heading, e.g. the three dots on Family. */
export function SectionIconButton({
  icon,
  accessibilityLabel,
  accessibilityHint,
  onPress,
}: {
  icon: IconName;
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && { backgroundColor: theme.tintSoft },
      ]}
    >
      <Icon name={icon} size={24} color={theme.text} />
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
  card: {
    padding: Spacing.gutter,
    gap: Spacing.three,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.twoHalf,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  flex: {
    flex: 1,
  },
  link: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.twoHalf,
    minHeight: 72,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  iconButton: {
    width: MinTapTarget,
    height: MinTapTarget,
    borderRadius: MinTapTarget / 2,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: -Spacing.two,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
  },
  dimmed: {
    opacity: 0.5,
  },
});
