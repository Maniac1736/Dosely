import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/empty-state';
import { EpisodeCard } from '@/components/episode-card';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ControlSizes, fontFor, FontSizes, MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { episodeState, groupIntoEpisodes, type Episode } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { isoDateOf } from '@/data/schedule';
import { useNow } from '@/hooks/use-now';
import { useLanguageScript } from '@/hooks/use-language-script';
import { useFontScale, useTheme } from '@/hooks/use-theme';

/**
 * The current user's treatments, grouped by what they were for: the ones still being taken
 * first, then the finished ones, each newest first.
 */
export default function HistoryScreen() {
  const { t } = useTranslation();
  const script = useLanguageScript();
  const theme = useTheme();
  const scale = useFontScale();
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, prescriptions, loaded, error } = useFamilyData();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  const today = isoDateOf(now);
  const episodes = groupIntoEpisodes(
    t,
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

  const isCurrent = (episode: Episode) => {
    const state = episodeState(episode, today);
    return state === 'ongoing' || state === 'upcoming';
  };
  const sections = [
    { key: 'current', title: t('history.current'), episodes: results.filter(isCurrent) },
    { key: 'finished', title: t('history.finished'), episodes: results.filter((e) => !isCurrent(e)) },
  ];

  if (episodes.length === 0) {
    return (
      <Screen title={t('history.title')}>
        {error ? (
          <ThemedText themeColor="dangerText">{error}</ThemedText>
        ) : !loaded ? (
          <ThemedText themeColor="textSecondary">{t('common.loading')}</ThemedText>
        ) : (
          <EmptyState
            icon="history"
            title={t('history.emptyTitle')}
            body={t('history.emptyBody')}
          />
        )}
      </Screen>
    );
  }

  return (
    <Screen
      title={t('history.title')}
      sticky={
        <View
          style={[
            styles.searchBox,
            // Like a text field: no outline until it has focus, so it never changes size.
            {
              backgroundColor: theme.backgroundElement,
              borderColor: focused ? theme.tint : theme.backgroundElement,
            },
          ]}>
          <Icon name="search" size={22} color={theme.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('history.searchPlaceholder')}
            placeholderTextColor={theme.textSecondary}
            selectionColor={theme.tint}
            accessibilityLabel={t('history.searchLabel')}
            autoCorrect={false}
            returnKeyType="search"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={[
              styles.searchInput,
              {
                color: theme.text,
                fontFamily: fontFor(600, script),
                fontSize: FontSizes.input.fontSize * scale,
              },
            ]}
          />
          {query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('history.clearSearch')}
              onPress={() => setQuery('')}
              style={styles.clearButton}>
              <Icon name="close" size={22} color={theme.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      }>
      {results.length === 0 ? (
        <ThemedText themeColor="textSecondary">
          {t('history.nothingFound', { query: query.trim() })}
        </ThemedText>
      ) : null}

      {sections.map((section) =>
        section.episodes.length === 0 ? null : (
          <View key={section.key} style={styles.section}>
            {/* Headings only once there is both kind; one kind needs no label. */}
            {sections.every((s) => s.episodes.length > 0) ? (
              <ThemedText type="section" accessibilityRole="header">
                {section.title}
              </ThemedText>
            ) : null}
            {section.episodes.map((episode) => (
              <EpisodeCard
                key={episode.id}
                episode={episode}
                today={today}
                onPress={() => router.push(`/history/${episode.id}`)}
              />
            ))}
          </View>
        )
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.twoHalf,
  },
  // The text field's box: 56 tall, radius 16.
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: ControlSizes.field,
    paddingLeft: Spacing.three,
    borderRadius: Radius.input,
    borderWidth: 2,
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
});
