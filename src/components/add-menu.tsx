import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ControlSizes, Radius, Spacing, type ThemeColor } from '@/constants/theme';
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
  const { t } = useTranslation();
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
        accessibilityLabel={t('addMenu.add')}
        accessibilityHint={t('addMenu.addHint')}
        onPress={() => setOpen(true)}
      />
      <BottomSheet visible={open} onClose={() => setOpen(false)}>
        <ThemedText type="cardName" accessibilityRole="header">
          {t('addMenu.add')}
        </ThemedText>
        <View style={styles.options}>
          <Choice
            icon="pill"
            iconColor="primary"
            iconFill="tintSoft"
            title={t('addMenu.prescription')}
            line={t('addMenu.prescriptionLine')}
            onPress={() => go('/prescription-new')}
          />
          <Choice
            icon="water"
            iconColor="water"
            iconFill="waterSoft"
            title={t('addMenu.water')}
            line={
              settings.enabled
                ? t('addMenu.waterOn', { every: intervalPhrase(t, settings.intervalMin) })
                : t('addMenu.waterLine')
            }
            onPress={() => go('/water')}
          />
        </View>
        <Button label={t('common.cancel')} variant="text" onPress={() => setOpen(false)} />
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
        <Icon name={icon} size={22} color={theme[iconColor]} />
      </View>
      <View style={styles.text}>
        <ThemedText type="item">{title}</ThemedText>
        <ThemedText type="detail" themeColor="textSecondary">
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
  // Laid out like an option card: 72 tall at least, radius 20, the icon in a 44 circle.
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: ControlSizes.optionCard,
    paddingVertical: Spacing.twoHalf,
    borderRadius: Radius.option,
  },
  icon: {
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
});
