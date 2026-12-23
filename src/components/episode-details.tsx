import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { episodeState, groupIntoEpisodes, type Episode } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { canStop, useDeletes } from '@/data/delete';
import { formatDay, formatEpisodeDates, formatMonthYear } from '@/data/format';
import { outcomeDue, outcomeSummary } from '@/data/outcomes';
import { photoDataUri, type PhotoSource } from '@/data/prescription-photo';
import { courseDoses, isoDateOf } from '@/data/schedule';
import type { Dose, Prescription } from '@/data/types';
import { usePrescriptionPhoto } from '@/data/use-prescription-photo';
import { useNow } from '@/hooks/use-now';
import { usePhotoPicker } from '@/hooks/use-photo-picker';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { Card } from './card';
import { ConfirmDialog } from './confirm-dialog';
import { EpisodeStateBadge } from './episode-state-badge';
import { FormError } from './form-error';
import { Icon } from './icon';
import { MedicineCourseCard } from './medicine-course-card';
import { useMedicineActions } from './medicine-actions';
import { OutcomeBadge, OutcomeForm } from './outcome';
import { PreparingPhoto } from './photo-choice-buttons';
import { PrescriptionPhotos } from './prescription-photos';
import { Screen } from './screen';
import { ThemedText } from './themed-text';
import { timelineStatus } from './timeline-item';
import { useToast } from './toast';
import { SkyCard } from './today-hero';

type Back = NonNullable<ComponentProps<typeof Screen>['back']>;

/**
 * One episode: a card with its state, dates, doctor and every dose so far as one bar
 * (marigold while it is going on, soft blue once it is over); how it went; the
 * prescription photo; and each medicine's course. Used by the History tab, by a family
 * member's page (ownerUid: whose episode it is; only its owner can change anything) and,
 * on top of Add prescription, by "Last time you had this".
 */
export function EpisodeDetails({
  episodeId,
  back,
  ownerUid,
}: {
  episodeId: string;
  back: Back;
  /** Whose episode it is. The current user's if not given. */
  ownerUid?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, prescriptions, logs, loaded } = useFamilyData();
  const actions = useMedicineActions();

  const today = isoDateOf(now);
  const owner = ownerUid ?? me.uid;
  const isMine = owner === me.uid;
  const episode = groupIntoEpisodes(
    t,
    medicines.filter((m) => m.ownerUid === owner),
    prescriptions.filter((p) => p.ownerUid === owner)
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
  const state = episodeState(episode, today);
  // Every dose at set times so far, across the medicines ("only when needed" ones are never due).
  const doses = episode.medicines
    .filter((m) => m.schedule.type !== 'asNeeded')
    .flatMap((m) => courseDoses(m, logs, today));

  return (
    <Screen
      title={episode.title}
      back={back}
      hero={
        <SkyCard
          part={state === 'ongoing' || state === 'upcoming' ? 'Morning' : 'Afternoon'}
          art={false}
          style={styles.hero}>
          <EpisodeStateBadge state={state} />
          <View style={styles.heroTitle}>
            <ThemedText type="title" accessibilityRole="header">
              {episode.title}
            </ThemedText>
            <ThemedText type="defaultBold" style={{ color: theme.skyMuted }}>
              {t('episode.course', { dates: formatEpisodeDates(t, episode.startDate, episode.endDate) })}
            </ThemedText>
          </View>
          {prescription ? (
            <View style={styles.headerFacts}>
              <View style={styles.row}>
                <Icon name="today" size={20} color={theme.skyMuted} />
                <ThemedText style={styles.flex}>
                  {t('episode.prescribed', { date: formatDay(t, prescription.date) })}
                </ThemedText>
              </View>
              {prescription.doctor ? (
                <View style={styles.row}>
                  <Icon name="doctor" size={20} color={theme.skyMuted} />
                  <ThemedText style={styles.flex}>{prescription.doctor}</ThemedText>
                </View>
              ) : null}
            </View>
          ) : null}
          <CourseBar doses={doses} now={now} graceMinutes={me.graceMinutes} />
        </SkyCard>
      }>

      {prescription && prescription.ownerUid === me.uid ? (
        <Button
          label={t('episode.editDetails')}
          icon="edit"
          variant="secondary"
          size="medium"
          fit
          accessibilityHint={t('episode.editDetailsHint')}
          onPress={() =>
            router.push({ pathname: '/prescription-edit', params: { id: prescription.id } })
          }
        />
      ) : null}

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

      {isMine && episode.medicines.every((m) => m.ownerUid === me.uid) ? (
        <DeleteCourse episode={episode} onDeleted={() => leave(back)} />
      ) : null}

      {/* It speaks of a past prescription: only once the course is over. */}
      {state === 'finished' || state === 'stopped' ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.safety}>
          {t('episode.safety')}
        </ThemedText>
      ) : null}
    </Screen>
  );
}

/**
 * Every dose of the course so far as one bar: green taken, grey skipped, red missed, empty
 * still to take; with "4 of 6 doses taken, 1 missed" under it. Nothing before one is due.
 */
function CourseBar({ doses, now, graceMinutes }: { doses: Dose[]; now: number; graceMinutes: number }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const counted = doses.filter((d) => d.status === 'taken' || new Date(d.scheduledAt).getTime() <= now);
  if (counted.length === 0) return null;
  const statuses = counted.map((d) => timelineStatus(d, now, graceMinutes));
  const count = (status: string) => statuses.filter((s) => s === status).length;
  const taken = count('taken');
  const skipped = count('skipped');
  const missed = count('missed');
  const rest = counted.length - taken - skipped - missed;
  const words = t('courseCard.takenOfDue', { taken, count: counted.length });
  const label = missed > 0 ? t('dayProgress.withMissed', { words, count: missed }) : words;
  const parts = [
    { n: taken, color: theme.successText },
    { n: skipped, color: theme.textFaint },
    { n: missed, color: theme.danger },
    { n: rest, color: 'transparent' },
  ].filter((p) => p.n > 0);

  return (
    <View
      style={styles.bar}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: counted.length, now: taken }}>
      <View style={[styles.track, { backgroundColor: theme.skyTrack }]}>
        {parts.map((p, i) => (
          <View key={i} style={{ flex: p.n, backgroundColor: p.color }} />
        ))}
      </View>
      <ThemedText type="defaultBold">{label}</ThemedText>
    </View>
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
      <Card style={styles.outcome}>
        <OutcomeBadge outcome={prescription.outcome} />
        <ThemedText type="item">{outcomeSummary(t, prescription, episode)}</ThemedText>
        {prescription.outcomeNote ? <ThemedText>“{prescription.outcomeNote}”</ThemedText> : null}
        {isOwner ? (
          <Button
            label={t('outcome.change')}
            icon="edit"
            variant="secondary"
            size="medium"
            fit
            onPress={() => setChanging(true)}
          />
        ) : null}
      </Card>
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

  // No photo yet: a dashed box to add one, small enough not to take over the page.
  if (!isOwner) return <ThemedText themeColor="textSecondary">{t('photos.noPhoto')}</ThemedText>;
  const busy = picker.preparing || saving;
  return (
    <View style={[styles.addPhoto, { borderColor: theme.borderStrong }]}>
      <View style={styles.row}>
        <Icon name="photo" size={24} color={theme.textSecondary} />
        <ThemedText themeColor="textSecondary" style={styles.flex}>
          {t('photos.noPhotoYetAdd')}
        </ThemedText>
      </View>
      {busy ? <PreparingPhoto /> : null}
      <View style={styles.photoButtons}>
        <Button
          label={t('photos.take')}
          icon="camera"
          variant="secondary"
          size="medium"
          disabled={busy}
          onPress={() => add('camera')}
        />
        <Button
          label={t('photos.choose')}
          icon="photo"
          variant="secondary"
          size="medium"
          disabled={busy}
          onPress={() => add('library')}
        />
      </View>
      <FormError message={picker.error ?? error} />
    </View>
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
  hero: {
    gap: Spacing.three,
  },
  heroTitle: {
    gap: Spacing.half,
  },
  headerFacts: {
    gap: Spacing.one,
  },
  flex: {
    flex: 1,
  },
  bar: {
    gap: Spacing.two,
  },
  track: {
    flexDirection: 'row',
    height: 12,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  outcome: {
    gap: Spacing.twoHalf,
    alignItems: 'flex-start',
  },
  addPhoto: {
    gap: Spacing.twoHalf,
    padding: Spacing.three,
    borderRadius: Radius.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  photoButtons: {
    gap: Spacing.two,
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
