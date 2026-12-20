import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { EpisodeStateBadge } from '@/components/episode-state-badge';
import { Icon } from '@/components/icon';
import { OutcomeBadge } from '@/components/outcome';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ButtonHeight, FontFamilies, FontSizes, MinTapTarget, Radius, Spacing } from '@/constants/theme';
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
          <EmptyState
            icon="history"
            title="No past treatments yet"
            body="Each prescription you add on Today is kept here, grouped by what it was for, so you can see what worked last time."
          />
        )}
      </Screen>
    );
  }

  return (
    <Screen
      title="Past treatments"
      sticky={
        <View
          style={[
            styles.searchBox,
            { backgroundColor: theme.backgroundElement, borderColor: theme.borderStrong },
          ]}>
          <Icon name="search" size={22} color={theme.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search problem, medicine or doctor"
            placeholderTextColor={theme.textSecondary}
            selectionColor={theme.tint}
            accessibilityLabel="Search history by problem, medicine or doctor"
            autoCorrect={false}
            returnKeyType="search"
            style={[
              styles.searchInput,
              {
                color: theme.text,
                fontFamily: FontFamilies.semiBold,
                fontSize: FontSizes.input.fontSize * scale,
              },
            ]}
          />
          {query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => setQuery('')}
              style={styles.clearButton}>
              <Icon name="close" size={22} color={theme.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      }>
      {results.length === 0 ? (
        <ThemedText themeColor="textSecondary">Nothing found for “{query.trim()}”.</ThemedText>
      ) : null}

      {results.map((episode) => (
        <Card
          key={episode.id}
          accessibilityHint="Opens the episode details"
          onPress={() => router.push(`/history/${episode.id}`)}
          style={styles.card}>
          <View style={styles.titleRow}>
            <ThemedText type="cardName" style={styles.flex}>
              {episode.title}
            </ThemedText>
            <Icon name="chevron" size={22} color={theme.textSecondary} />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {formatEpisodeDates(episode.startDate, episode.endDate)}
          </ThemedText>

          {episode.prescription?.doctor ? (
            <View style={styles.row}>
              <Icon name="doctor" size={20} color={theme.textSecondary} />
              <ThemedText style={styles.flex}>{episode.prescription.doctor}</ThemedText>
            </View>
          ) : null}

          <View style={styles.row}>
            <Icon name="pill" size={20} color={theme.textSecondary} />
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
            {episode.prescription?.photoId ? <Chip label="Photo" icon="photo" /> : null}
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: ButtonHeight,
    paddingLeft: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1.5,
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
    gap: Spacing.two,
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
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
});
