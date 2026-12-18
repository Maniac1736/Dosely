import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { OutcomeBadge } from '@/components/outcome-badge';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { formatDay, formatMonthYear } from '@/data/format';
import { episodesNewestFirst, getMember, medicinesForEpisode } from '@/data/queries';
import { useTheme } from '@/hooks/use-theme';

export default function HistoryScreen() {
  const theme = useTheme();
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const results = episodesNewestFirst()
    .map((episode) => ({
      episode,
      member: getMember(episode.memberId),
      medicines: medicinesForEpisode(episode.id),
    }))
    .filter(
      ({ episode, medicines }) =>
        q === '' ||
        episode.title.toLowerCase().includes(q) ||
        medicines.some((m) => m.name.toLowerCase().includes(q))
    );

  return (
    <Screen
      title="History"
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
            placeholder="Search problem or medicine"
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel="Search history by problem or medicine"
            autoCorrect={false}
            returnKeyType="search"
            style={[styles.searchInput, { color: theme.text }]}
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

      {results.map(({ episode, member, medicines }) => {
        const ongoing = episode.endDate === null;
        return (
          <Pressable
            key={episode.id}
            accessibilityRole="button"
            accessibilityHint="Opens the episode details"
            onPress={() => router.push(`/history/${episode.id}`)}
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              pressed && styles.pressed,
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
              {member?.name} ·{' '}
              {ongoing ? `Since ${formatDay(episode.startDate)}` : formatMonthYear(episode.startDate)}
            </ThemedText>

            <View style={styles.row}>
              <Icon name="doctor" size={24} color={theme.tint} />
              <ThemedText>{episode.doctor}</ThemedText>
            </View>

            <View style={styles.row}>
              <Icon name="pill" size={24} color={theme.tint} />
              <View style={styles.flex}>
                {medicines.map((m) => (
                  <ThemedText key={m.id}>
                    {m.name} <ThemedText themeColor="textSecondary">{m.strength}</ThemedText>
                  </ThemedText>
                ))}
              </View>
            </View>

            <OutcomeBadge outcome={episode.outcome} />
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTapTarget + 4,
    paddingLeft: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1.5,
    marginTop: Spacing.two,
  },
  searchInput: {
    flex: 1,
    alignSelf: 'stretch',
    fontSize: 20,
  },
  clearButton: {
    width: MinTapTarget,
    height: MinTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1.5,
    gap: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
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
});
