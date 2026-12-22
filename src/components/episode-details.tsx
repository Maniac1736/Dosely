import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { episodeState, groupIntoEpisodes, type Episode } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { canStop, useDeletes } from '@/data/delete';
import { formatDay, formatEpisodeDates, formatMonthYear } from '@/data/format';
import { outcomeDue, outcomeSummary } from '@/data/outcomes';
import { photoDataUri, type PhotoSource } from '@/data/prescription-photo';
import { courseDoses, isoDateOf } from '@/data/schedule';
import type { Prescription } from '@/data/types';
import { usePrescriptionPhoto } from '@/data/use-prescription-photo';
import { useNow } from '@/hooks/use-now';
import { usePhotoPicker } from '@/hooks/use-photo-picker';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { ConfirmDialog } from './confirm-dialog';
import { EpisodeStateBadge } from './episode-state-badge';
import { FormError } from './form-error';
import { Icon } from './icon';
import { MedicineCourseCard } from './medicine-course-card';
import { useMedicineActions } from './medicine-actions';
import { OutcomeBadge, OutcomeForm } from './outcome';
import { PhotoChoiceButtons, PreparingPhoto } from './photo-choice-buttons';
import { PrescriptionPhotos } from './prescription-photos';
import { Screen } from './screen';
import { ThemedText } from './themed-text';
import { useToast } from './toast';

type Back = NonNullable<ComponentProps<typeof Screen>['back']>;

/**
 * One episode: how it went, the prescription photo, doctor and date, and each medicine's
 * course. Used by the History tab and, on top of Add prescription, by "Last time you had this".
 */
export function EpisodeDetails({ episodeId, back }: { episodeId: string; back: Back }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, prescriptions, logs, loaded } = useFamilyData();
  const actions = useMedicineActions();

  const today = isoDateOf(now);
  const episode = groupIntoEpisodes(
    t,
    medicines.filter((m) => m.ownerUid === me.uid),
    prescriptions.filter((p) => p.ownerUid === me.uid)
  ).find((e) => e.id === episodeId);

  if (!episode) {
    return (
      <Screen title={loaded ? t('common.notFound') : t('common.loading')} back={back}>
        {loaded ? (
          <ThemedText themeColor="textSecondary">{t('episode.notFound')}</ThemedText>
        ) : null}
      </Screen>
    );
  }

  const { prescription } = episode;

  return (
    <Screen
      title={episode.title}
      back={back}
      subtitle={t('episode.course', { dates: formatEpisodeDates(t, episode.startDate, episode.endDate) })}
      header={
        <View style={styles.headerFacts}>
          {prescription ? (
            <View style={styles.row}>
              <Icon name="today" size={20} color={theme.textSecondary} />
              <ThemedText themeColor="text">
                {t('episode.prescribed', { date: formatDay(t, prescription.date) })}
              </ThemedText>
            </View>
          ) : null}
          {prescription?.doctor ? (
            <View style={styles.row}>
              <Icon name="doctor" size={20} color={theme.textSecondary} />
              <ThemedText themeColor="text">{prescription.doctor}</ThemedText>
            </View>
          ) : null}
          <EpisodeStateBadge state={episodeState(episode, today)} />
        </View>
      }>

      {prescription ? (
        <OutcomeSection
          episode={{ ...episode, prescription }}
          isOwner={prescription.ownerUid === me.uid}
          due={outcomeDue(episode, logs, now, me.graceMinutes)}
        />
      ) : null}

      {prescription ? (
        <Section title={t('episode.photo')}>
          <PrescriptionPhotoSection
            prescription={prescription}
            isOwner={prescription.ownerUid === me.uid}
          />
        </Section>
      ) : null}

      <Section title={t('episode.medicinesAndCourse')}>
        {episode.medicines.length === 0 ? (
          <ThemedText themeColor="textSecondary">{t('episode.noMedicines')}</ThemedText>
        ) : (
          episode.medicines.map((medicine) => (
            <MedicineCourseCard
              key={medicine.id}
              medicine={medicine}
              doses={courseDoses(medicine, logs, today)}
              now={now}
              canAddSkipReason={medicine.ownerUid === me.uid}
              onEdit={
                medicine.ownerUid === me.uid
                  ? () => router.push({ pathname: '/medicine-form', params: { id: medicine.id } })
                  : undefined
              }
              onStop={
                medicine.ownerUid === me.uid && canStop(medicine, today)
                  ? () => actions.open(medicine, 'stop')
                  : undefined
              }
              onDelete={
                medicine.ownerUid === me.uid ? () => actions.open(medicine, 'delete') : undefined
              }
            />
          ))
        )}
      </Section>
      {actions.sheet}

      {episode.medicines.every((m) => m.ownerUid === me.uid) ? (
        <DeleteCourse episode={episode} onDeleted={() => leave(back)} />
      ) : null}

      <ThemedText type="small" themeColor="textSecondary" style={styles.safety}>
        {t('episode.safety')}
      </ThemedText>
    </Screen>
  );
}

/** Goes back the way the back button would, after the episode was deleted. */
function leave(back: Back) {
  if (back.onPress) back.onPress();
  else if (router.canGoBack()) router.back();
  else router.replace('/history');
}

/**
 * "Delete this course": the prescription, its photo, its medicines and all their doses,
 * after asking. Then back to History.
 */
function DeleteCourse({ episode, onDeleted }: { episode: Episode; onDeleted: () => void }) {
  const { t } = useTranslation();
  const deletes = useDeletes();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const count = episode.medicines.length;
  const name = t('episode.deleteName', {
    problem: episode.problem,
    date: formatMonthYear(t, episode.prescription?.date ?? episode.startDate),
  });
  const question =
    count === 0 ? t('episode.deleteQuestion', { name }) : t('episode.deleteWithMedicines', { name, count });
  const detail = count === 0 ? t('episode.deleteDetail') : t('episode.deleteDetailMedicines', { count });

  const remove = async () => {
    setError(null);
    setDeleting(true);
    try {
      if (episode.prescription) await deletes.deletePrescription(episode.prescription.id);
      else await deletes.deleteMedicines(episode.medicines.map((m) => m.id));
      setAsking(false);
      toast(t('episode.deleted', { name: episode.problem }));
      onDeleted();
    } catch (e) {
      setError(dataErrorMessage(e));
      setDeleting(false);
    }
  };

  return (
    <>
      <Button
        label={t('episode.deleteCourse')}
        icon="trash"
        variant="danger"
        onPress={() => {
          setError(null);
          setAsking(true);
        }}
      />
      {asking ? (
        <ConfirmDialog
          question={question}
          detail={detail}
          confirmLabel={t('common.delete')}
          tone="danger"
          loading={deleting}
          error={error}
          onConfirm={remove}
          onCancel={() => setAsking(false)}
        />
      ) : null}
    </>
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
  const { t } = useTranslation();
  const [changing, setChanging] = useState(false);
  const { prescription } = episode;

  if (!prescription.outcome) {
    if (!due || !isOwner) return null;
    return (
      <Section title={t('outcome.title')}>
        <OutcomeForm episode={episode} />
      </Section>
    );
  }
  if (changing) {
    return (
      <Section title={t('outcome.title')}>
        <OutcomeForm
          episode={episode}
          onDone={() => setChanging(false)}
          onCancel={() => setChanging(false)}
        />
      </Section>
    );
  }
  return (
    <Section title={t('outcome.title')}>
      <OutcomeBadge outcome={prescription.outcome} />
      <ThemedText type="defaultBold">{outcomeSummary(t, prescription, episode)}</ThemedText>
      {prescription.outcomeNote ? <ThemedText>“{prescription.outcomeNote}”</ThemedText> : null}
      {isOwner ? (
        <Button label={t('outcome.change')} variant="secondary" onPress={() => setChanging(true)} />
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
  const { t } = useTranslation();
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
        <ThemedText themeColor="textSecondary">{t('photos.loading')}</ThemedText>
      </View>
    );
  }
  if (photo.status === 'ready') {
    return (
      <>
        <PrescriptionPhotos photos={[photoDataUri(photo.base64)]} large />
        <ThemedText type="small" themeColor="textSecondary">
          {t('photos.tapToZoom')}
        </ThemedText>
      </>
    );
  }
  if (photo.status === 'error') {
    return <ThemedText themeColor="dangerText">{photo.message}</ThemedText>;
  }

  // No photo yet.
  if (!isOwner) return <ThemedText themeColor="textSecondary">{t('photos.noPhoto')}</ThemedText>;
  return (
    <>
      <ThemedText themeColor="textSecondary">{t('photos.noPhotoYetAdd')}</ThemedText>
      {picker.preparing || saving ? <PreparingPhoto /> : null}
      <PhotoChoiceButtons disabled={picker.preparing || saving} onChoose={add} />
      <FormError message={picker.error ?? error} />
    </>
  );
}

/** A section: a heading and its content, no card around it. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="section" accessibilityRole="header">
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  headerFacts: {
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  section: {
    gap: Spacing.twoHalf,
    marginTop: Spacing.two,
  },
  safety: {
    marginTop: Spacing.four,
  },
});
