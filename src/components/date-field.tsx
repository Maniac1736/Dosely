import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ButtonHeight, Radius, Spacing } from '@/constants/theme';
import { formatPickerDate } from '@/data/format';
import { useControlFill } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { DateButton } from './date-button';
import { Icon } from './icon';
import { ThemedText } from './themed-text';

export type DateFieldProps = {
  label: string;
  value: string;
  minimum?: string;
  onChange: (date: string) => void;
};

export function DateField(props: DateFieldProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];
  const display = formatPickerDate(t, props.value);
  return (
    <View style={styles.field}>
      <ThemedText type="defaultBold">{props.label}</ThemedText>
      <DateButton {...props} label={`${props.label}, ${display}`}>
        <View style={[styles.box, { backgroundColor: fill }]}>
          <ThemedText style={styles.date}>{display}</ThemedText>
          <Icon name="today" size={22} color={theme.textSecondary} />
        </View>
      </DateButton>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: Spacing.two },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: ButtonHeight,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.medium,
  },
  date: { flex: 1 },
});
