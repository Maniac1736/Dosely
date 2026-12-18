import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { DoseCard } from '@/components/dose-card';
import { Icon, type IconName } from '@/components/icon';
import { Screen } from '@/components/screen';
import { MEMBER_STATUS_UI, StatusMark } from '@/components/status-mark';
import { ThemedText } from '@/components/themed-text';
import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useDoses } from '@/data/dose-store';
import { memberDoseStatus } from '@/data/dose-status';
import { formatToday, TIMES_OF_DAY, timeOfDay, type TimeOfDay } from '@/data/format';
import { dosesForMember, getMedicine } from '@/data/queries';
import { members } from '@/data/sample-data';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

const SECTION_ICONS: Record<TimeOfDay, IconName> = {
  Morning: 'morning',
  Afternoon: 'afternoon',
  Night: 'night',
};

export default function TodayScreen() {
  const theme = useTheme();
  const now = useNow();
  const { currentUser } = useCurrentUser();
  const { doses, canUpdateDose, setDoseStatus } = useDoses();
  // null until a chip is tapped, so the view follows the current user (e.g. after login).
  const [pickedMemberId, setPickedMemberId] = useState<string | null>(null);
  const viewedMemberId = pickedMemberId ?? currentUser.id;
  const viewedMember = members.find((m) => m.id === viewedMemberId) ?? currentUser;
  const isOwnView = viewedMember.id === currentUser.id;

  const rows = dosesForMember(doses, viewedMember.id)
    .map((dose) => {
      const medicine = getMedicine(dose.medicineId);
      return medicine ? { dose, medicine } : null;
    })
    .filter((row) => row !== null)
    .sort((a, b) => a.dose.scheduledAt.localeCompare(b.dose.scheduledAt));

  const takenCount = rows.filter((r) => r.dose.status === 'taken').length;

  return (
    <Screen
      title="Today"
      subtitle={`${formatToday()} · ${takenCount} of ${rows.length} taken`}
      header={
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}>
          {members.map((member) => {
            const selected = member.id === viewedMember.id;
            const status = memberDoseStatus(dosesForMember(doses, member.id), now);
            const ui = MEMBER_STATUS_UI[status];
            return (
              <Pressable
                key={member.id}
                accessibilityRole="button"
                accessibilityLabel={`${member.name}: ${ui.label}`}
                accessibilityState={{ selected }}
                onPress={() => setPickedMemberId(member.id)}
                style={({ pressed }) => [
                  styles.chip,
                  selected
                    ? { backgroundColor: theme.tintSoft, borderColor: theme.tint, borderWidth: 3 }
                    : { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                  pressed && styles.pressed,
                ]}>
                <StatusMark status={status} size={22} />
                <ThemedText type="defaultBold" themeColor={ui.color}>
                  {member.name}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>
      }>
      {!isOwnView ? (
        <View style={[styles.viewOnly, { backgroundColor: theme.backgroundSelected }]}>
          <ThemedText type="smallBold">
            Viewing {viewedMember.name}&apos;s doses. Only {viewedMember.name} can mark them.
          </ThemedText>
        </View>
      ) : null}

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
            {sectionRows.map(({ dose, medicine }) => (
              <DoseCard
                key={dose.id}
                dose={dose}
                medicine={medicine}
                now={now}
                canEdit={canUpdateDose(dose)}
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTapTarget - 4,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
  },
  viewOnly: {
    padding: Spacing.three,
    borderRadius: Radius.medium,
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
