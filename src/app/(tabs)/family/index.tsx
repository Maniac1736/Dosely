import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { MEMBER_STATUS_UI, StatusMark } from '@/components/status-mark';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useDoses } from '@/data/dose-store';
import { memberDayLine, summarizeMemberDay, type MemberDoseStatus } from '@/data/dose-status';
import { dosesForMember } from '@/data/queries';
import { members } from '@/data/sample-data';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

const LEGEND: MemberDoseStatus[] = ['done', 'missed', 'none'];

export default function FamilyScreen() {
  const theme = useTheme();
  const now = useNow();
  const { doses } = useDoses();

  return (
    <Screen
      title="Family"
      subtitle="Tap a name to see their doses today"
      header={
        <View style={styles.legend}>
          {LEGEND.map((status) => (
            <View key={status} style={styles.legendItem}>
              <StatusMark status={status} size={20} />
              <ThemedText type="small" themeColor="textSecondary">
                {MEMBER_STATUS_UI[status].label}
              </ThemedText>
            </View>
          ))}
        </View>
      }>
      {members.map((member) => {
        const summary = summarizeMemberDay(dosesForMember(doses, member.id), now);
        const ui = MEMBER_STATUS_UI[summary.status];
        const line = memberDayLine(summary);

        return (
          <Pressable
            key={member.id}
            accessibilityRole="button"
            accessibilityLabel={`${member.name}: ${ui.label}. ${line}.`}
            accessibilityHint="Opens their doses for today"
            onPress={() => router.push(`/family/${member.id}`)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: summary.status === 'missed' ? theme.danger : theme.border,
              },
              pressed && styles.pressed,
            ]}>
            <StatusMark status={summary.status} size={44} />
            <View style={styles.info}>
              <ThemedText type="title" themeColor={ui.color} style={styles.name}>
                {member.name}
              </ThemedText>
              <ThemedText themeColor={summary.status === 'missed' ? 'danger' : 'textSecondary'}>
                {line}
              </ThemedText>
            </View>
            <ThemedText type="title" themeColor="textSecondary">
              ›
            </ThemedText>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.three,
    rowGap: Spacing.one,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 112,
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 2,
  },
  pressed: {
    opacity: 0.7,
  },
  info: {
    flex: 1,
    gap: Spacing.one,
  },
  name: {
    fontSize: 30,
    lineHeight: 36,
  },
});
