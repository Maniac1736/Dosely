import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { DoseCard } from '@/components/dose-card';
import { Icon, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useDoses } from '@/data/dose-store';
import { formatToday, TIMES_OF_DAY, timeOfDay, type TimeOfDay } from '@/data/format';
import { getMedicine, getMember } from '@/data/queries';
import { members } from '@/data/sample-data';
import { useTheme } from '@/hooks/use-theme';

const SECTION_ICONS: Record<TimeOfDay, IconName> = {
  Morning: 'morning',
  Afternoon: 'afternoon',
  Night: 'night',
};

export default function TodayScreen() {
  const theme = useTheme();
  const { doses, setDoseStatus } = useDoses();
  // null shows everyone's doses.
  const [memberFilter, setMemberFilter] = useState<string | null>(null);

  const rows = doses
    .map((dose) => {
      const medicine = getMedicine(dose.medicineId);
      const member = medicine && getMember(medicine.memberId);
      return medicine && member ? { dose, medicine, member } : null;
    })
    .filter((row) => row !== null)
    .filter((row) => memberFilter === null || row.member.id === memberFilter)
    .sort((a, b) => a.dose.scheduledAt.localeCompare(b.dose.scheduledAt));

  const takenCount = rows.filter((r) => r.dose.status === 'taken').length;

  const filterOptions: { id: string | null; label: string }[] = [
    { id: null, label: 'Everyone' },
    ...members.map((m) => ({ id: m.id, label: m.name })),
  ];

  return (
    <Screen
      title="Today"
      subtitle={`${formatToday()} · ${takenCount} of ${rows.length} taken`}
      header={
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {filterOptions.map((option) => {
            const selected = option.id === memberFilter;
            return (
              <Pressable
                key={option.label}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setMemberFilter(option.id)}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    backgroundColor: selected ? theme.tint : theme.backgroundElement,
                    borderColor: selected ? theme.tint : theme.border,
                  },
                  pressed && styles.pressed,
                ]}>
                <ThemedText type="defaultBold" themeColor={selected ? 'onTint' : 'text'}>
                  {option.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>
      }>
      {rows.length === 0 ? (
        <ThemedText themeColor="textSecondary">No medicines today.</ThemedText>
      ) : null}

      {TIMES_OF_DAY.map((section) => {
        const sectionRows = rows.filter((r) => timeOfDay(r.dose.scheduledAt) === section);
        if (sectionRows.length === 0) return null;
        return (
          <View key={section} style={styles.section}>
            <View style={styles.sectionHeader}>
              <Icon name={SECTION_ICONS[section]} size={28} color={theme.tint} />
              <ThemedText type="subtitle" accessibilityRole="header">
                {section}
              </ThemedText>
            </View>
            {sectionRows.map(({ dose, medicine, member }) => (
              <DoseCard
                key={dose.id}
                dose={dose}
                medicine={medicine}
                member={member}
                onChangeStatus={(status) => setDoseStatus(dose.id, status)}
              />
            ))}
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: {
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  chip: {
    minHeight: MinTapTarget - 4,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    justifyContent: 'center',
  },
  section: {
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
});
