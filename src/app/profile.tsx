import { StyleSheet, View } from 'react-native';

import { FirebaseTestButton } from '@/components/firebase-test-button';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { flaggedMedicinesFor, getMember } from '@/data/queries';
import { CURRENT_MEMBER_ID } from '@/data/sample-data';
import { useTheme } from '@/hooks/use-theme';

export default function ProfileScreen() {
  const theme = useTheme();
  const member = getMember(CURRENT_MEMBER_ID);
  const flagged = flaggedMedicinesFor(CURRENT_MEMBER_ID);

  if (!member) {
    return <Screen title="Profile" subtitle="No profile found." />;
  }

  return (
    <Screen title="Profile">
      <View style={styles.identity}>
        <View style={[styles.avatar, { backgroundColor: theme.tintSoft }]}>
          <ThemedText type="title" themeColor="tint">
            {member.name.charAt(0)}
          </ThemedText>
        </View>
        <View>
          <ThemedText type="subtitle">{member.name}</ThemedText>
          <ThemedText themeColor="textSecondary">{member.relation}</ThemedText>
        </View>
      </View>

      <View
        style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Allergies
        </ThemedText>
        {member.allergies.length === 0 ? (
          <ThemedText themeColor="textSecondary">No known allergies</ThemedText>
        ) : (
          <View style={styles.chips}>
            {member.allergies.map((allergy) => (
              <View key={allergy} style={[styles.chip, { backgroundColor: theme.warningSoft }]}>
                <Icon name="warning" size={22} color={theme.warning} />
                <ThemedText type="defaultBold">{allergy}</ThemedText>
              </View>
            ))}
          </View>
        )}
      </View>

      <View
        style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Flagged medicines
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Medicines that caused a problem before. Tell the doctor.
        </ThemedText>
        {flagged.length === 0 ? (
          <ThemedText themeColor="textSecondary">None</ThemedText>
        ) : (
          flagged.map((f) => (
            <View
              key={f.id}
              style={[styles.flagged, { backgroundColor: theme.warningSoft, borderColor: theme.warning }]}>
              <Icon name="warning" size={28} color={theme.warning} />
              <View style={styles.flex}>
                <ThemedText type="defaultBold">{f.name}</ThemedText>
                <ThemedText>{f.reason}</ThemedText>
              </View>
            </View>
          ))
        )}
      </View>

      <FirebaseTestButton />
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1.5,
    gap: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
  },
  flagged: {
    flexDirection: 'row',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1.5,
    alignItems: 'flex-start',
  },
  flex: {
    flex: 1,
  },
});
