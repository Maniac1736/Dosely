import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Spacing } from '@/constants/theme';
import { episodeState, type Episode } from '@/data/episodes';
import { formatEpisodeDates } from '@/data/format';
import { strengthLabel } from '@/data/schedule';
import { useTheme } from '@/hooks/use-theme';

import { Card } from './card';
import { Chip } from './chip';
import { EpisodeStateBadge } from './episode-state-badge';
import { Icon } from './icon';
import { MedicineIcon } from './medicine-icon';
import { OutcomeBadge } from './outcome';
import { ThemedText } from './themed-text';

/**
 * One episode in a list: its title and dates, the doctor, each medicine, and badges for
 * its state, how it went and whether it has a photo. Tapping opens it. Used by History
 * (your own) and by a family member's page (theirs).
 */
export function EpisodeCard({
  episode,
  today,
  onPress,
}: {
  episode: Episode;
  today: string;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <Card accessibilityHint={t('history.openHint')} onPress={onPress} style={styles.card}>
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
  );
}

const styles = StyleSheet.create({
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
