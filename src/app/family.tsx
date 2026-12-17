import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useDoses } from '@/data/dose-store';
import { dosesForMember } from '@/data/queries';
import { members } from '@/data/sample-data';
import { useTheme } from '@/hooks/use-theme';

export default function FamilyScreen() {
  const theme = useTheme();
  const { doses } = useDoses();

  return (
    <Screen title="Family" subtitle="Today's medicines for everyone">
      {members.map((member) => {
        const memberDoses = dosesForMember(doses, member.id);
        const total = memberDoses.length;
        const taken = memberDoses.filter((d) => d.status === 'taken').length;
        const allDone = total > 0 && taken === total;
        const progress = total === 0 ? 0 : taken / total;

        return (
          <View
            key={member.id}
            accessible
            accessibilityLabel={`${member.name}: ${
              total === 0 ? 'no medicines today' : `${taken} of ${total} taken`
            }`}
            style={[
              styles.card,
              {
                backgroundColor: allDone ? theme.successSoft : theme.backgroundElement,
                borderColor: allDone ? theme.success : theme.border,
              },
            ]}>
            <View style={[styles.avatar, { backgroundColor: theme.tintSoft }]}>
              <ThemedText type="subtitle" themeColor="tint">
                {member.name.charAt(0)}
              </ThemedText>
            </View>

            <View style={styles.info}>
              <ThemedText type="subtitle">{member.name}</ThemedText>
              <ThemedText themeColor={allDone ? 'success' : 'textSecondary'}>
                {total === 0 ? 'No medicines today' : `${taken} of ${total} taken`}
              </ThemedText>
              {total > 0 ? (
                <View style={[styles.track, { backgroundColor: theme.border }]}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${progress * 100}%`,
                        backgroundColor: allDone ? theme.success : theme.tint,
                      },
                    ]}
                  />
                </View>
              ) : null}
            </View>

            {allDone ? <Icon name="checkCircle" size={44} color={theme.success} /> : null}
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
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
