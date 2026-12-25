import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { Icon } from './icon';
import { ThemedText } from './themed-text';

export type MedicineNotices = { medicineName: string; lines: string[] };

type NoticePanelProps = {
  notices: MedicineNotices[];
  saving: boolean;
  onGoBack: () => void;
  onSaveAnyway: () => void;
};

/**
 * Shown in place of Save when something typed is possible but unusual, like two times two
 * minutes apart or 50000 mg. Nothing is saved until "Save anyway" is tapped.
 */
export function NoticePanel({ notices, saving, onGoBack, onSaveAnyway }: NoticePanelProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View accessibilityRole="alert">
      <Card tone="warning" style={styles.panel}>
        <View style={styles.titleRow}>
          <Icon name="warning" size={28} color={theme.warning} />
          <ThemedText type="section" style={styles.flex}>
            {t('medicineNotice.title')}
          </ThemedText>
        </View>
        {notices.map(({ medicineName, lines }) => (
          <View key={medicineName} style={styles.item}>
            {notices.length > 1 ? <ThemedText type="defaultBold">{medicineName}</ThemedText> : null}
            {lines.map((line) => (
              <ThemedText key={line}>{line}</ThemedText>
            ))}
          </View>
        ))}
        <ThemedText type="defaultBold">{t('medicineNotice.saveIfRight')}</ThemedText>
        <Button label={t('healthWarning.goBack')} disabled={saving} onPress={onGoBack} />
        <Button
          label={t('healthWarning.saveAnyway')}
          variant="secondary"
          loading={saving}
          onPress={onSaveAnyway}
        />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: Spacing.twoHalf,
    padding: Spacing.gutter,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  item: {
    gap: Spacing.one,
  },
});
