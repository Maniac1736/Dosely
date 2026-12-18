import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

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

import { BigButton } from './big-button';
import { EpisodeStateBadge } from './episode-state-badge';
import { FormError } from './form-error';
import { Icon } from './icon';
import { MedicineCourseCard } from './medicine-course-card';
import { OutcomeBadge, OutcomeForm } from './outcome';
import { PhotoChoiceButtons, PreparingPhoto } from './photo-choice-buttons';
import { PrescriptionPhotos } from './prescription-photos';
import { Screen } from './screen';
import { ThemedText } from './themed-text';

type Back = NonNullable<ComponentProps<typeof Screen>['back']>;

/**
 * One episode: how it went, the prescription photo, doctor and date, and each medicine's
 * course. Used by the History tab and, on top of Add prescription, by "Last time you had this".
 */
export function EpisodeDetails({ episodeId, back }: { episodeId: string; back: Back }) {
  const theme = useTheme();
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, prescriptions, logs, loaded } = useFamilyData();

  const today = isoDateOf(now);
  const episode = groupIntoEpisodes(
    medicines.filter((m) => m.ownerUid === me.uid),
    prescriptions.filter((p) => p.ownerUid === me.uid)
  ).find((e) => e.id === episodeId);

  if (!episode) {
    return (
      <Screen title={loaded ? 'Not found' : 'Loading…'} back={back}>
        {loaded ? (
          <ThemedText themeColor="textSecondary">This episode could not be found.</ThemedText>
        ) : null}
      </Screen>
    );
  }

  const { prescription } = episode;

  return (
    <Screen title={episode.title} back={back}>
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

/** A flat section: a hairline above and a heading, no card around it. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.section, { borderTopColor: theme.border }]}>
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
    marginTop: Spacing.two,
    paddingTop: Spacing.four,
    borderTopWidth: 1,
  },
  safety: {
    marginTop: Spacing.four,
  },
});
