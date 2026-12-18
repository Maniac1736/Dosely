import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { EpisodeStateBadge } from '@/components/episode-state-badge';
import { Icon } from '@/components/icon';
import { OutcomeBadge } from '@/components/outcome';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { FontFamilies, FontSizes, MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { episodeState, groupIntoEpisodes } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { formatEpisodeDates } from '@/data/format';
import { isoDateOf } from '@/data/schedule';
import { useNow } from '@/hooks/use-now';
import { useFontScale, useTheme } from '@/hooks/use-theme';

/** Past treatments: the current user's medicines, grouped by what they were for, newest first. */
export default function HistoryScreen() {
  const theme = useTheme();
  const scale = useFontScale();
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, prescriptions, loaded, error } = useFamilyData();
  const [query, setQuery] = useState('');

  const today = isoDateOf(now);
  const episodes = groupIntoEpisodes(
    medicines.filter((m) => m.ownerUid === me.uid),
    prescriptions.filter((p) => p.ownerUid === me.uid)
  );
  const q = query.trim().toLowerCase();
  const results = episodes.filter(
    (episode) =>
      q === '' ||
      episode.problem.toLowerCase().includes(q) ||
      (episode.prescription?.doctor.toLowerCase().includes(q) ?? false) ||
      episode.medicines.some((m) => m.name.toLowerCase().includes(q))
  );

  if (episodes.length === 0) {
    return (
      <Screen title="Past treatments">
        {error ? (
          <ThemedText themeColor="dangerText">{error}</ThemedText>
        ) : !loaded ? (
          <ThemedText themeColor="textSecondary">Loading…</ThemedText>
        ) : (
          <View
            style={[styles.empty, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
            <Icon name="history" size={40} color={theme.tint} />
            <ThemedText type="subtitle">No past treatments yet.</ThemedText>
            <ThemedText themeColor="textSecondary">
              Each prescription you add on Today is kept here, grouped by what it was for, so
              you can see what worked last time.
            </ThemedText>
          </View>
        )}
      </Screen>
    );
  }

  return (
    <Screen
      title="Past treatments"
      header={
        <View
          style={[
            styles.searchBox,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}>
          <Icon name="search" size={26} color={theme.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search problem, medicine or doctor"
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Search history by problem, medicine or doctor"
            autoCorrect={false}
            returnKeyType="search"
            style={[
              styles.searchInput,
              {
                color: theme.text,
                fontFamily: FontFamilies.body500,
                fontSize: FontSizes.default.fontSize * scale,
              },
            ]}
          />
          {query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => setQuery('')}
              style={styles.clearButton}>
              <Icon name="close" size={24} color={theme.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      }>
      {results.length === 0 ? (
        <ThemedText themeColor="textSecondary">Nothing found for “{query.trim()}”.</ThemedText>
      ) : null}

      {results.length > 0 ? (
      <View style={[styles.list, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
      {results.map((episode, i) => (
        <Pressable
          key={episode.id}
          accessibilityRole="button"
          accessibilityHint="Opens the episode details"
          onPress={() => router.push(`/history/${episode.id}`)}
          style={({ pressed }) => [
            styles.card,
            i > 0 && { borderTopWidth: 1, borderTopColor: theme.border },
            pressed && { backgroundColor: theme.backgroundSelected },
          ]}>
          <View style={styles.titleRow}>
            <ThemedText type="subtitle" style={styles.flex}>
              {episode.title}
            </ThemedText>
            <ThemedText type="subtitle" themeColor="textSecondary">
              ›
            </ThemedText>
          </View>
          <ThemedText themeColor="textSecondary">
            {formatEpisodeDates(episode.startDate, episode.endDate)}
          </ThemedText>

          {episode.prescription?.doctor ? (
            <View style={styles.row}>
              <Icon name="doctor" size={24} color={theme.tint} />
              <ThemedText>{episode.prescription.doctor}</ThemedText>
            </View>
          ) : null}

          <View style={styles.row}>
            <Icon name="pill" size={24} color={theme.tint} />
            <View style={styles.flex}>
              {episode.medicines.length === 0 ? (
                <ThemedText themeColor="textSecondary">No medicines</ThemedText>
              ) : null}
              {episode.medicines.map((m) => (
                <ThemedText key={m.id}>
                  {m.name} <ThemedText themeColor="textSecondary">{m.strength}</ThemedText>
                </ThemedText>
              ))}
            </View>
          </View>

          <View style={styles.badges}>
            <EpisodeStateBadge state={episodeState(episode, today)} />
            {episode.prescription?.outcome ? (
              <OutcomeBadge outcome={episode.prescription.outcome} />
            ) : null}
            {episode.prescription?.photoId ? (
              <View style={styles.photoMark}>
                <Icon name="photo" size={22} color={theme.textSecondary} />
                <ThemedText type="small" themeColor="textSecondary">
                  Photo
                </ThemedText>
              </View>
            ) : null}
          </View>
        </Pressable>
      ))}
      </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: {
    alignItems: 'flex-start',
    gap: Spacing.two,
    padding: Spacing.four,
    borderRadius: Radius.large,
    borderWidth: 1,
  },
  list: {
    borderRadius: Radius.medium,
    borderWidth: 1,
    overflow: 'hidden',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTapTarget + 4,
    paddingLeft: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1,
    marginTop: Spacing.two,
  },
  searchInput: {
    flex: 1,
    alignSelf: 'stretch',
  },
  clearButton: {
    width: MinTapTarget,
    height: MinTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.three,
  },
  photoMark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
});
