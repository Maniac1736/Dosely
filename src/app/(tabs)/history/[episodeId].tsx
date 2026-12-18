import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
import { EpisodeStateBadge } from '@/components/episode-state-badge';
import { FormError } from '@/components/form-error';
import { Icon } from '@/components/icon';
import { MedicineCourseCard } from '@/components/medicine-course-card';
import { OutcomeBadge, OutcomeForm } from '@/components/outcome';
import { PhotoChoiceButtons, PreparingPhoto } from '@/components/photo-choice-buttons';
import { PrescriptionPhotos } from '@/components/prescription-photos';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { episodeState, groupIntoEpisodes, type Episode } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { formatDay, formatEpisodeDates } from '@/data/format';
import { outcomeDue, outcomeSummary } from '@/data/outcomes';
import { photoDataUri, type PhotoSource } from '@/data/prescription-photo';
import { courseDoses, isoDateOf } from '@/data/schedule';
import type { Prescription } from '@/data/types';
import { usePrescriptionPhoto } from '@/data/use-prescription-photo';
import { useNow } from '@/hooks/use-now';
import { usePhotoPicker } from '@/hooks/use-photo-picker';
import { useTheme } from '@/hooks/use-theme';

const BACK = { label: 'History', fallbackHref: '/history' } as const;

/** One episode: the prescription photo, doctor and date, and each medicine's course. */
export default function EpisodeDetailScreen() {
  const theme = useTheme();
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, prescriptions, logs, loaded } = useFamilyData();
  const { episodeId } = useLocalSearchParams<{ episodeId: string }>();

  const today = isoDateOf(now);
  const episode = groupIntoEpisodes(
    medicines.filter((m) => m.ownerUid === me.uid),
    prescriptions.filter((p) => p.ownerUid === me.uid)
  ).find((e) => e.id === episodeId);

  if (!episode) {
    return (
      <Screen title={loaded ? 'Not found' : 'Loading…'} back={BACK}>
        {loaded ? (
          <ThemedText themeColor="textSecondary">This episode could not be found.</ThemedText>
        ) : null}
      </Screen>
    );
  }

  const { prescription } = episode;

  return (
    <Screen title={episode.title} back={BACK}>
      <View style={styles.headerFacts}>
        {prescription ? (
          <View style={styles.row}>
            <Icon name="today" size={24} color={theme.tint} />
            <ThemedText>Prescribed {formatDay(prescription.date)}</ThemedText>
          </View>
        ) : null}
        {prescription?.doctor ? (
          <View style={styles.row}>
            <Icon name="doctor" size={24} color={theme.tint} />
            <ThemedText>{prescription.doctor}</ThemedText>
          </View>
        ) : null}
        <ThemedText themeColor="textSecondary">
          Course: {formatEpisodeDates(episode.startDate, episode.endDate)}
        </ThemedText>
        <EpisodeStateBadge state={episodeState(episode, today)} />
      </View>

      {prescription ? (
        <OutcomeSection
          episode={{ ...episode, prescription }}
          isOwner={prescription.ownerUid === me.uid}
          due={outcomeDue(episode, logs, now, me.graceMinutes)}
        />
      ) : null}

      {prescription ? (
        <Section title="Prescription photo">
          <PrescriptionPhotoSection
            prescription={prescription}
            isOwner={prescription.ownerUid === me.uid}
          />
        </Section>
      ) : null}

      <Section title="Medicines and course">
        {episode.medicines.length === 0 ? (
          <ThemedText themeColor="textSecondary">No medicines recorded.</ThemedText>
        ) : (
          episode.medicines.map((medicine) => (
            <MedicineCourseCard
              key={medicine.id}
              medicine={medicine}
              doses={courseDoses(medicine, logs, today)}
              now={now}
              onEdit={
                medicine.ownerUid === me.uid
                  ? () => router.push({ pathname: '/medicine-form', params: { id: medicine.id } })
                  : undefined
              }
            />
          ))
        )}
      </Section>

      <ThemedText type="small" themeColor="textSecondary" style={styles.safety}>
        This is a record of a past prescription. Ask your doctor before taking any of these
        medicines again.
      </ThemedText>
    </Screen>
  );
}

/**
 * How the treatment went: the saved answer (the owner can change it), or the question once
 * the course is over. Nothing while it is still going or for ongoing medicines.
 */
function OutcomeSection({
  episode,
  isOwner,
  due,
}: {
  episode: Episode & { prescription: Prescription };
  isOwner: boolean;
  due: boolean;
}) {
  const [changing, setChanging] = useState(false);
  const { prescription } = episode;

  if (!prescription.outcome) {
    if (!due || !isOwner) return null;
    return (
      <Section title="Outcome">
        <OutcomeForm episode={episode} />
      </Section>
    );
  }
  if (changing) {
    return (
      <Section title="Outcome">
        <OutcomeForm
          episode={episode}
          onDone={() => setChanging(false)}
          onCancel={() => setChanging(false)}
        />
      </Section>
    );
  }
  return (
    <Section title="Outcome">
      <OutcomeBadge outcome={prescription.outcome} />
      <ThemedText type="defaultBold">{outcomeSummary(prescription, episode)}</ThemedText>
      {prescription.outcomeNote ? <ThemedText>“{prescription.outcomeNote}”</ThemedText> : null}
      {isOwner ? (
        <BigButton label="Change outcome" variant="secondary" onPress={() => setChanging(true)} />
      ) : null}
    </Section>
  );
}

/** The photo (tap for full screen with zoom), or "Add photo" for the owner if there is none. */
function PrescriptionPhotoSection({
  prescription,
  isOwner,
}: {
  prescription: Prescription;
  isOwner: boolean;
}) {
  const theme = useTheme();
  const photo = usePrescriptionPhoto(prescription.photoId);
  const { addPrescriptionPhoto } = useFamilyData();
  const picker = usePhotoPicker();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (source: PhotoSource) => {
    setError(null);
    const picked = await picker.pick(source);
    if (!picked) return;
    setSaving(true);
    try {
      await addPrescriptionPhoto(prescription.id, picked);
    } catch (e) {
      setError(dataErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (photo.status === 'loading') {
    return (
      <View style={styles.row}>
        <ActivityIndicator color={theme.tint} />
        <ThemedText themeColor="textSecondary">Loading photo…</ThemedText>
      </View>
    );
  }
  if (photo.status === 'ready') {
    return (
      <>
        <PrescriptionPhotos photos={[photoDataUri(photo.base64)]} large />
        <ThemedText type="small" themeColor="textSecondary">
          Tap the photo to see it full screen and zoom in.
        </ThemedText>
      </>
    );
  }
  if (photo.status === 'error') {
    return <ThemedText themeColor="dangerText">{photo.message}</ThemedText>;
  }

  // No photo yet.
  if (!isOwner) return <ThemedText themeColor="textSecondary">No photo added.</ThemedText>;
  return (
    <>
      <ThemedText themeColor="textSecondary">No photo yet. Add photo:</ThemedText>
      {picker.preparing || saving ? <PreparingPhoto /> : null}
      <PhotoChoiceButtons disabled={picker.preparing || saving} onChoose={add} />
      <FormError message={picker.error ?? error} />
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="subtitle" accessibilityRole="header">
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  headerFacts: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  section: {
    gap: Spacing.three,
    marginTop: Spacing.three,
  },
  safety: {
    marginTop: Spacing.four,
  },
});
