import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { groupIntoEpisodes } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { findPastEpisodes, pastEpisodeSentences } from '@/data/past-episodes';
import { isoDateOf } from '@/data/schedule';
import { useNow } from '@/hooks/use-now';
import { useShadows, useTheme } from '@/hooks/use-theme';

import { Icon } from './icon';
import { ThemedText } from './themed-text';

/**
 * "Last time you had this": the user's most recent earlier episode for a similar problem,
 * with its doctor, medicines and outcome. Tap to open it. For reference only; there is
 * deliberately no way to copy the old medicines.
 */
export function LastTimeCard({ problem }: { problem: string }) {
  const theme = useTheme();
  const shadows = useShadows();
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, prescriptions } = useFamilyData();

  const episodes = groupIntoEpisodes(
    medicines.filter((m) => m.ownerUid === me.uid),
    prescriptions.filter((p) => p.ownerUid === me.uid)
  );
  const [latest, ...older] = findPastEpisodes(problem, episodes, isoDateOf(now));
  if (!latest) return null;
  const sentences = pastEpisodeSentences(latest);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Last time you had this. ${sentences.join(' ')}`}
      accessibilityHint="Opens that episode. Your prescription stays filled in."
      onPress={() =>
        router.push({ pathname: '/episode/[episodeId]', params: { episodeId: latest.id } })
      }
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border, boxShadow: shadows.card },
        pressed && styles.pressed,
      ]}>
      <View style={styles.titleRow}>
        <Icon name="history" size={26} color={theme.tint} />
        <ThemedText type="defaultBold" style={styles.flex}>
          Last time you had this
        </ThemedText>
        <ThemedText type="smallBold" themeColor="tint">
          Open ›
        </ThemedText>
      </View>
      {sentences.map((sentence) => (
        <ThemedText key={sentence}>{sentence}</ThemedText>
      ))}
      {older.length > 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          You had something similar {older.length === 1 ? 'once' : `${older.length} times`} before
          that too. See History.
        </ThemedText>
      ) : null}
      <ThemedText type="small" themeColor="textSecondary">
        For reference only. Your doctor decides today&apos;s treatment.
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1.5,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.7,
  },
});
