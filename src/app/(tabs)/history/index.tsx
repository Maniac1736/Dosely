import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/empty-state';
import { EpisodeCard } from '@/components/episode-card';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ButtonHeight, fontFor, FontSizes, MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { groupIntoEpisodes } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { isoDateOf } from '@/data/schedule';
import { useNow } from '@/hooks/use-now';
import { useLanguageScript } from '@/hooks/use-language-script';
import { useFontScale, useTheme } from '@/hooks/use-theme';

/** Past treatments: the current user's medicines, grouped by what they were for, newest first. */
export default function HistoryScreen() {
  const { t } = useTranslation();
  const script = useLanguageScript();
  const theme = useTheme();
  const scale = useFontScale();
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, prescriptions, loaded, error } = useFamilyData();
  const [query, setQuery] = useState('');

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
            { backgroundColor: theme.backgroundElement },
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

      {results.map((episode) => (
        <EpisodeCard
          key={episode.id}
          episode={episode}
          today={today}
          onPress={() => router.push(`/history/${episode.id}`)}
        />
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
    paddingLeft: Spacing.gutter,
    borderRadius: Radius.pill,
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
