import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { intervalPhrase } from '@/data/water';
import { useWater } from '@/data/water-data';
import { useTheme } from '@/hooks/use-theme';

import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { Card } from './card';
import { Icon, type IconName } from './icon';
import { HeaderIconButton } from './screen';
import { ThemedText } from './themed-text';

/**
 * Today's round ink "+": a small sheet with Add prescription and Water reminder. (The big
 * empty-state card goes straight to Add prescription.)
 */
export function AddMenuButton() {
  const [open, setOpen] = useState(false);
  const { settings } = useWater();

  const go = (href: Href) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <>
      <HeaderIconButton
        icon="add"
        tone="ink"
        accessibilityLabel="Add"
        accessibilityHint="Add a prescription or set up a water reminder"
        onPress={() => setOpen(true)}
      />
      <BottomSheet visible={open} onClose={() => setOpen(false)}>
        <ThemedText type="cardName" accessibilityRole="header">
          Add
        </ThemedText>
        <View style={styles.options}>
          <Choice
            icon="pill"
            iconColor="primary"
            iconFill="tintSoft"
            title="Add prescription"
            line="Medicines from your doctor, with their times"
            onPress={() => go('/prescription-new')}
          />
          <Choice
            icon="water"
            iconColor="water"
            iconFill="waterSoft"
            title="Water reminder"
            line={
              settings.enabled
                ? `On, ${intervalPhrase(settings.intervalMin)}. Tap to change.`
                : 'A gentle nudge to drink, with a daily goal'
            }
            onPress={() => go('/water')}
          />
        </View>
        <Button label="Cancel" variant="text" onPress={() => setOpen(false)} />
      </BottomSheet>
    </>
  );
}

function Choice({
  icon,
  iconColor,
  iconFill,
  title,
  line,
  onPress,
}: {
  icon: IconName;
  iconColor: ThemeColor;
  iconFill: ThemeColor;
  title: string;
  line: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Card onPress={onPress} accessibilityLabel={`${title}. ${line}`} style={styles.choice}>
      <View style={[styles.icon, { backgroundColor: theme[iconFill] }]}>
        <Icon name={icon} size={26} color={theme[iconColor]} />
      </View>
      <View style={styles.text}>
        <ThemedText type="item">{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {line}
        </ThemedText>
      </View>
      <Icon name="chevron" size={20} color={theme.textSecondary} />
    </Card>
  );
}

const styles = StyleSheet.create({
  options: {
    gap: Spacing.two,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: 76,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
});
