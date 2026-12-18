import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { MEMBER_STATUS_UI, StatusMark } from '@/components/status-mark';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useDoses } from '@/data/dose-store';
import { memberDoseStatus, type MemberDoseStatus } from '@/data/dose-status';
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
      subtitle="Today's medicines for everyone"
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
        const memberDoses = dosesForMember(doses, member.id);
        const total = memberDoses.length;
        const taken = memberDoses.filter((d) => d.status === 'taken').length;
        const status = memberDoseStatus(memberDoses, now);
        const ui = MEMBER_STATUS_UI[status];
        const progress = total === 0 ? 0 : taken / total;
        const countText = total === 0 ? 'No medicines today' : `${taken} of ${total} taken`;

        return (
          <View
            key={member.id}
            accessible
            accessibilityLabel={`${member.name}: ${ui.label}. ${countText}.`}
            style={[
              styles.card,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: status === 'missed' ? theme.danger : theme.border,
              },
            ]}>
            <View style={[styles.avatar, { backgroundColor: theme.tintSoft }]}>
              <ThemedText type="subtitle" themeColor="tint">
                {member.name.charAt(0)}
              </ThemedText>
            </View>

            <View style={styles.info}>
              <View style={styles.nameRow}>
                <ThemedText type="subtitle" themeColor={ui.color}>
                  {member.name}
                </ThemedText>
                <StatusMark status={status} size={26} />
              </View>
              <ThemedText themeColor="textSecondary">
                {countText} · {ui.label}
              </ThemedText>
              {total > 0 ? (
                <View style={[styles.track, { backgroundColor: theme.border }]}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${progress * 100}%`, backgroundColor: theme[ui.color] },
                    ]}
                  />
                </View>
              ) : null}
            </View>
          </View>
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
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1.5,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: Spacing.one,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  track: {
    height: 10,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    marginTop: Spacing.one,
  },
  fill: {
    height: '100%',
    borderRadius: Radius.pill,
  },
});
