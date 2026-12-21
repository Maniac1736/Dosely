import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { EpisodeStateBadge } from '@/components/episode-state-badge';
import { Icon } from '@/components/icon';
import { OutcomeBadge } from '@/components/outcome';
import { MedicineIcon } from '@/components/medicine-icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ButtonHeight, fontFor, FontSizes, MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { episodeState, groupIntoEpisodes } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { formatEpisodeDates } from '@/data/format';
import { isoDateOf, strengthLabel } from '@/data/schedule';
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
        <Card
          key={episode.id}
          accessibilityHint={t('history.openHint')}
          onPress={() => router.push(`/history/${episode.id}`)}
          style={styles.card}>
          <View style={styles.titleRow}>
            <ThemedText type="cardName" style={styles.flex}>
              {episode.title}
            </ThemedText>
            <Icon name="chevron" size={22} color={theme.textSecondary} />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {formatEpisodeDates(t, episode.startDate, episode.endDate)}
          </ThemedText>

          {episode.prescription?.doctor ? (
            <View style={styles.row}>
              <Icon name="doctor" size={20} color={theme.textSecondary} />
              <ThemedText style={styles.flex}>{episode.prescription.doctor}</ThemedText>
            </View>
          ) : null}

          {episode.medicines.length === 0 ? (
            <ThemedText themeColor="textSecondary">{t('history.noMedicines')}</ThemedText>
          ) : null}
          {episode.medicines.map((m) => (
            <View key={m.id} style={styles.titleRow}>
              <MedicineIcon id={m.id} />
              <ThemedText style={styles.flex}>
                {m.name} <ThemedText themeColor="textSecondary">{strengthLabel(t, m)}</ThemedText>
              </ThemedText>
            </View>
          ))}

          <View style={styles.badges}>
            <EpisodeStateBadge state={episodeState(episode, today)} />
            {episode.prescription?.outcome ? (
              <OutcomeBadge outcome={episode.prescription.outcome} />
            ) : null}
            {episode.prescription?.photoId ? <Chip label={t('history.photo')} icon="photo" /> : null}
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
