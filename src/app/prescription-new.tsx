import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View, type TextInputInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DateField } from '@/components/date-field';
import { FormError } from '@/components/form-error';
import { HealthWarningPanel, type MedicineWarning } from '@/components/health-warning';
import { NoticePanel, type MedicineNotices } from '@/components/notice-panel';
import { Icon } from '@/components/icon';
import { LastTimeCard } from '@/components/last-time-card';
import {
  HowLongFields,
  HowOftenFields,
  MedicineBasicsFields,
  MedicineCheck,
} from '@/components/medicine-steps';
import { PhotoChoiceButtons, PreparingPhoto } from '@/components/photo-choice-buttons';
import { MedicineIcon } from '@/components/medicine-icon';
import { PrescriptionPhotos } from '@/components/prescription-photos';
import {
  ReadFailed,
  ReadFromPhotoBanner,
  ReadingPrescription,
  ReadWarnings,
} from '@/components/prescription-reading';
import { Screen } from '@/components/screen';
import { StepDots } from '@/components/step-dots';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { prefillFromReading, type Prefill } from '@/data/ai-prefill';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { addDays, daysBetween, toLocalIsoDate } from '@/data/format';
import { findHealthMatches } from '@/data/health-warnings';
import { draftNotices } from '@/data/medicine-notices';
import {
  checkBasics,
  checkHowLong,
  checkHowOften,
  draftTitle,
  newMedicineDraft,
  validateMedicineDraft,
  type MedicineDraft,
} from '@/data/medicine-draft';
import type { PhotoSource } from '@/data/prescription-photo';
import { isValidIsoDate } from '@/data/schedule';
import type { NewMedicine, PrescriptionPhoto } from '@/data/types';
import { usePhotoPicker } from '@/hooks/use-photo-picker';
import { useTheme } from '@/hooks/use-theme';
import type { TFunction } from '@/i18n';
import { ReadPrescriptionError, readPrescription } from '@/lib/ai';

/**
 * Where the flow is: 1 photo, 2 what it is for and its medicines, then for each medicine
 * in turn 3 how often and 4 how long (`index` is which medicine).
 */
type Stage = { step: 1 } | { step: 2 } | { step: 3 | 4; index: number };

function stepIssue(t: TFunction, stage: Stage, problem: string, drafts: MedicineDraft[]): string | null {
  if (stage.step === 1) return null;
  if (stage.step === 2) {
    // "What is it for?" is required: History groups medicines by it.
    if (!problem.trim()) return t('medicineCheck.problem');
    for (const [i, draft] of drafts.entries()) {
      const issue = checkBasics(t, draft);
      if (issue) {
        return drafts.length > 1 ? t('newPrescription.medicineIssue', { n: i + 1, issue }) : issue;
      }
    }
    return null;
  }
  const draft = drafts[stage.index];
  return stage.step === 3 ? checkHowOften(t, draft) : checkHowLong(t, draft);
}

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * Add prescription, in four steps with a dot for each: 1. photo (optional); 2. what it is
 * for, the doctor and date, and the medicines on it (name, amount, food, notes);
 * 3. how often and 4. how long, for each medicine in turn, ending with every medicine's
 * summary and Save. Next (or Save) stays at the bottom of the screen.
 *
 * With a photo, step 1 offers "Read my prescription": the Dosely AI server reads it and
 * steps 2 to 4 come pre-filled, with missing or uncertain required fields marked
 * "Please check". Each medicine read that way must then be ticked as checked against the
 * prescription before Save. Any failure, or "I'll type it myself", leads to typing it in.
 */
export default function NewPrescriptionScreen() {
  const { t } = useTranslation();
  const me = useCurrentUser();
  const { createPrescription, medicines: familyMedicines } = useFamilyData();
  const [stage, setStage] = useState<Stage>({ step: 1 });
  // Next on "What is it for?" goes to the doctor's name.
  const doctorRef = useRef<TextInputInstance>(null);

  // Step 1
  const [photo, setPhoto] = useState<PrescriptionPhoto | null>(null);
  const [photoSource, setPhotoSource] = useState<PhotoSource>('camera');
  const [confirmingPhoto, setConfirmingPhoto] = useState(false);
  const picker = usePhotoPicker();
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [confirmingReread, setConfirmingReread] = useState(false);
  const readAbort = useRef<AbortController | null>(null);
  // Set once the medicines were read from the photo; null when typed in.
  const [fromPhoto, setFromPhoto] = useState<{ warnings: string[] } | null>(null);
  // IDs of the medicines ticked as checked against the prescription.
  const [confirmed, setConfirmed] = useState<string[]>([]);

  // Step 2
  const [problem, setProblem] = useState('');
  const [doctor, setDoctor] = useState('');
  const [date, setDate] = useState(() => toLocalIsoDate(new Date()));
  const [detailsDate, setDetailsDate] = useState<string | null>(null);
  const [drafts, setDraftsState] = useState<MedicineDraft[]>(() => [newMedicineDraft()]);
  // Set when a medicine matches an allergy or flagged medicine; going on needs a second tap.
  const [warnings, setWarnings] = useState<MedicineWarning[] | null>(null);
  // Set when something typed is unusual, like two times 2 minutes apart; saving needs a second tap.
  const [notices, setNotices] = useState<MedicineNotices[] | null>(null);
  const setDrafts = (next: MedicineDraft[]) => {
    setDraftsState(next);
    setWarnings(null);
    setNotices(null);
  };
  const changeDraft = (next: MedicineDraft) => {
    setDrafts(drafts.map((d) => (d.id === next.id ? next : d)));
    // A medicine changed after it was ticked needs checking again.
    setConfirmed((ids) => ids.filter((k) => k !== next.id));
  };
  const allConfirmed = !fromPhoto || drafts.every((d) => confirmed.includes(d.id));

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const goTo = (next: Stage) => {
    setError(null);
    setWarnings(null);
    setNotices(null);
    setStage(next);
  };

  const previous = (from: Stage): Stage | null => {
    if (from.step === 1) return null;
    if (from.step === 2) return { step: 1 };
    if (from.step === 4) return { step: 3, index: from.index };
    return from.index > 0 ? { step: 4, index: from.index - 1 } : { step: 2 };
  };

  const back = () => {
    const to = previous(stage);
    if (to) goTo(to);
    else close();
  };

  // Android's back button goes to the previous step instead of closing everything.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stage.step === 1 || saving) return false;
      const to = previous(stage);
      if (!to) return false;
      setError(null);
      setWarnings(null);
      setNotices(null);
      setStage(to);
      return true;
    });
    return () => subscription.remove();
  }, [stage, saving]);

  const takeOrChoose = async (source: PhotoSource) => {
    const picked = await picker.pick(source);
    if (picked) {
      setPhoto(picked);
      setPhotoSource(source);
      setReadError(null);
    }
  };

  // Leaving the screen stops a read that is still going.
  useEffect(() => () => readAbort.current?.abort(), []);

  const applyPrefill = (prefill: Prefill) => {
    setProblem(prefill.problem);
    setDoctor(prefill.doctor);
    setDate(prefill.date);
    setDetailsDate(null);
    setDraftsState(prefill.drafts);
    setConfirmed([]);
    setFromPhoto({ warnings: prefill.warnings });
    goTo({ step: 2 });
  };

  /** Sends the photo to the AI server. On success, on to step 2 filled in. */
  const readPhoto = async () => {
    if (!photo || reading) return;
    const controller = new AbortController();
    readAbort.current = controller;
    setReadError(null);
    setError(null);
    setReading(true);
    try {
      const result = await readPrescription(photo.base64, 'image/jpeg', {
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        applyPrefill(prefillFromReading(result, toLocalIsoDate(new Date())));
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        setReadError(
          e instanceof ReadPrescriptionError && e.message
            ? e.message
            : t('prescription.readError.unavailable')
        );
      }
    } finally {
      if (readAbort.current === controller) {
        readAbort.current = null;
        setReading(false);
      }
    }
  };

  const cancelRead = () => {
    readAbort.current?.abort();
    readAbort.current = null;
    setReading(false);
  };

  /** Step 2 → 3: what it is for, the date, each medicine, then the allergy check. */
  const detailsDone = (confirmed: boolean) => {
    setError(null);
    const found = drafts
      .map((d) => ({
        medicineName: d.name.trim(),
        matches: findHealthMatches(d.name.trim(), me.allergies, me.flaggedMedicines),
      }))
      .filter((w) => w.matches.length > 0);
    if (found.length > 0 && !confirmed) {
      setWarnings(found);
      return;
    }
    // New medicines start on the prescription's date; if it changed, move those that
    // started on the old one. A medicine read from the photo "until" a date keeps its
    // number of days.
    const moved = drafts.map((d) => {
      if (detailsDate && d.startDate !== detailsDate) return d;
      const keepsDays =
        fromPhoto !== null &&
        d.length === 'until' &&
        isValidIsoDate(d.untilDate) &&
        isValidIsoDate(d.startDate);
      const shift = keepsDays ? daysBetween(d.startDate, date) : 0;
      return { ...d, startDate: date, untilDate: shift ? addDays(d.untilDate, shift) : d.untilDate };
    });
    setDraftsState(moved);
    if (moved.some((d, i) => drafts[i].startDate !== d.startDate)) setConfirmed([]);
    setDetailsDate(date);
    goTo({ step: 3, index: 0 });
  };

  const save = async (checked: boolean) => {
    if (!allConfirmed) {
      setError(t('newPrescription.tickEach'));
      return;
    }
    if (!checked) {
      const today = toLocalIsoDate(new Date());
      const mine = familyMedicines.filter((m) => m.ownerUid === me.uid);
      const found = drafts
        .map((d, i) => ({
          medicineName: draftTitle(t, d, i + 1),
          lines: draftNotices(t, d, [...mine, ...drafts.slice(0, i)], today),
        }))
        .filter((n) => n.lines.length > 0);
      if (found.length > 0) {
        setNotices(found);
        return;
      }
    }
    setNotices(null);
    const medicines: NewMedicine[] = [];
    for (const [i, draft] of drafts.entries()) {
      const result = validateMedicineDraft(t, draft);
      if (typeof result === 'string') {
        setError(
          drafts.length > 1 ? t('newPrescription.medicineIssue', { n: i + 1, issue: result }) : result
        );
        return;
      }
      medicines.push({ id: draft.id, ...result, problem: problem.trim() });
    }
    setError(null);
    setSaving(true);
    try {
      await createPrescription(
        {
          // Firestore requires a nonempty title. Use History's generic label.
          problem: problem.trim() || t('photos.prescription'),
          doctor: doctor.trim(),
          date,
          source: fromPhoto ? 'ai' : 'manual',
        },
        medicines,
        photo
      );
      close();
    } catch (e) {
      setError(dataErrorMessage(e));
      setSaving(false);
    }
  };

  const next = () => {
    if (missing) return;
    if (stage.step === 1) {
      goTo({ step: 2 });
      return;
    }
    if (stage.step === 2) {
      detailsDone(false);
      return;
    }
    if (stage.step === 3) {
      goTo({ step: 4, index: stage.index });
      return;
    }
    if (stage.index < drafts.length - 1) goTo({ step: 3, index: stage.index + 1 });
    else save(false);
  };

  const isLast = stage.step === 4 && stage.index === drafts.length - 1;
  /** The "I've checked this" tick box on the last step, for medicines read from the photo. */
  const confirmFor = (draft: MedicineDraft) =>
    isLast && fromPhoto
      ? {
          checked: confirmed.includes(draft.id),
          onChange: (checked: boolean) => {
            setError(null);
            setConfirmed((ids) =>
              checked ? [...ids, draft.id] : ids.filter((k) => k !== draft.id)
            );
          },
        }
      : undefined;
  const current = stage.step >= 3 && 'index' in stage ? drafts[stage.index] : null;
  const medicineHeader =
    current && 'index' in stage
      ? drafts.length > 1
        ? t('newPrescription.medicineOf', {
            n: stage.index + 1,
            count: drafts.length,
            title: draftTitle(t, current, stage.index + 1),
          })
        : draftTitle(t, current, 1)
      : null;

  const missing =
    stepIssue(t, stage, problem, drafts) ?? (isLast && !allConfirmed ? t('newPrescription.checkEach') : null);
  const footer = warnings || notices ? null : (
    <>
      <FormError message={error} />
      {stage.step === 1 && reading ? (
        <Button label={t('common.cancel')} variant="secondary" onPress={cancelRead} />
      ) : stage.step === 1 && photo && !fromPhoto ? (
        <>
          <Button
            label={readError ? t('newPrescription.tryAgain') : t('newPrescription.read')}
            disabled={picker.preparing}
            onPress={readPhoto}
          />
          <Button
            label={t('newPrescription.typeMyself')}
            variant="secondary"
            disabled={picker.preparing}
            onPress={() => goTo({ step: 2 })}
          />
        </>
      ) : stage.step === 1 && !photo ? (
        <Button
          label={t('newPrescription.skipPhoto')}
          variant="secondary"
          disabled={picker.preparing}
          onPress={() => goTo({ step: 2 })}
        />
      ) : (
        <>
          <Button
            label={isLast ? t('common.save') : t('intro.next')}
            loading={saving}
            disabled={picker.preparing || !!missing}
            disabledReason={missing ?? undefined}
            accessibilityLabel={
              isLast
                ? drafts.length > 1
                  ? t('newPrescription.saveWithMedicines', { count: drafts.length })
                  : t('newPrescription.save')
                : t('intro.next')
            }
            onPress={next}
          />
          {stage.step === 1 && photo && fromPhoto ? (
            <Button
              label={t('newPrescription.readAgainButton')}
              variant="secondary"
              disabled={picker.preparing}
              onPress={() => setConfirmingReread(true)}
            />
          ) : null}
        </>
      )}
    </>
  );

  return (
    <Screen
      title={t('newPrescription.title')}
      subtitle={t('medicineForm.stepOf', {
        step: stage.step,
        count: 4,
        name: t(`newPrescription.steps.${stage.step}`),
      })}
      header={<StepDots step={stage.step} count={4} />}
      back={{ label: t('common.back'), onPress: back }}
      footer={footer}>
      {stage.step === 1 ? (
        <>
          <ThemedText themeColor="textSecondary">
            {t('newPrescription.photoIntro')}
          </ThemedText>

          {photo ? (
            <>
              {reading ? (
                <ReadingPrescription />
              ) : (
                <>
                  <PrescriptionPhotos photos={[photo.uri]} large />
                  {readError ? <ReadFailed message={readError} /> : null}
                  {!fromPhoto ? (
                    <ThemedText themeColor="textSecondary">
                      {t('newPrescription.canRead')}
                    </ThemedText>
                  ) : null}
                  <View style={styles.row}>
                    <View style={styles.flex}>
                      <Button
                        label={t('newPrescription.retake')}
                        variant="secondary"
                        loading={picker.preparing}
                        onPress={() => takeOrChoose(photoSource)}
                      />
                    </View>
                    <View style={styles.flex}>
                      <Button
                        label={t('removable.remove')}
                        variant="danger"
                        disabled={picker.preparing}
                        onPress={() => setConfirmingPhoto(true)}
                      />
                    </View>
                  </View>
                </>
              )}
              {confirmingReread ? (
                <ConfirmDialog
                  question={t('newPrescription.readAgainQuestion')}
                  detail={t('newPrescription.readAgainDetail')}
                  confirmLabel={t('newPrescription.readAgain')}
                  onConfirm={() => {
                    setConfirmingReread(false);
                    readPhoto();
                  }}
                  onCancel={() => setConfirmingReread(false)}
                />
              ) : null}
              {confirmingPhoto ? (
                <ConfirmDialog
                  question={t('newPrescription.removePhoto')}
                  detail={t('newPrescription.removePhotoDetail')}
                  confirmLabel={t('removable.remove')}
                  tone="danger"
                  onConfirm={() => {
                    setConfirmingPhoto(false);
                    setPhoto(null);
                    setReadError(null);
                  }}
                  onCancel={() => setConfirmingPhoto(false)}
                />
              ) : null}
            </>
          ) : (
            <>
              {picker.preparing ? <PreparingPhoto /> : null}
              <PhotoChoiceButtons disabled={picker.preparing} onChoose={takeOrChoose} />
            </>
          )}
          <FormError message={picker.error} />
        </>
      ) : null}

      {stage.step >= 2 && fromPhoto ? <ReadFromPhotoBanner /> : null}

      {stage.step === 2 ? (
        <>
          {fromPhoto ? <ReadWarnings warnings={fromPhoto.warnings} /> : null}
          <TextField
            label={t('medicineSteps.problem')}
            value={problem}
            onChangeText={setProblem}
            placeholder={t('medicineSteps.problemPlaceholder')}
            autoCapitalize="sentences"
            maxLength={80}
            next={doctorRef}
          />
          <LastTimeCard problem={problem} />
          <TextField
            ref={doctorRef}
            returnKeyType="done"
            label={t('newPrescription.doctor')}
            hint={t('common.optional')}
            value={doctor}
            onChangeText={setDoctor}
            placeholder={t('newPrescription.doctorPlaceholder')}
            autoCapitalize="words"
            maxLength={80}
          />
          <DateField label={t('newPrescription.date')} value={date} onChange={setDate} />

          <ThemedText type="section" accessibilityRole="header" style={styles.sectionTitle}>
            {t('newPrescription.medicines')}
          </ThemedText>
          {photo ? (
            <View style={styles.photoHelp}>
              <ThemedText type="small" themeColor="textSecondary">
                {t('newPrescription.photoHelp')}
              </ThemedText>
              <PrescriptionPhotos photos={[photo.uri]} />
            </View>
          ) : null}
          {drafts.map((draft, index) => (
            <MedicineCard
              key={draft.id}
              number={index + 1}
              draft={draft}
              canRemove={drafts.length > 1}
              onChange={changeDraft}
              onRemove={() => setDrafts(drafts.filter((d) => d.id !== draft.id))}
            />
          ))}
          <Button
            label={t('newPrescription.addMedicine')}
            variant="secondary"
            onPress={() => setDrafts([...drafts, newMedicineDraft({ startDate: date })])}
          />
          {warnings ? (
            <HealthWarningPanel
              warnings={warnings}
              saving={false}
              continueLabel={t('medicineForm.continueAnyway')}
              onGoBack={() => setWarnings(null)}
              onSaveAnyway={() => detailsDone(true)}
            />
          ) : null}
        </>
      ) : null}

      {current && 'index' in stage ? (
        <>
          <View style={styles.medicineHeader} accessible accessibilityRole="header">
            <ThemedText type="cardName">{medicineHeader}</ThemedText>
          </View>
          {stage.step === 3 ? (
            <HowOftenFields draft={current} onChange={changeDraft} />
          ) : (
            <>
              <HowLongFields draft={current} onChange={changeDraft} />
              {isLast && drafts.length > 1 ? null : (
                <MedicineCheck draft={current} confirm={confirmFor(current)} />
              )}
              {isLast && drafts.length > 1 ? (
                <View style={styles.all}>
                  <ThemedText type="section" accessibilityRole="header">
                    {t('newPrescription.allMedicines')}
                  </ThemedText>
                  {drafts.map((draft, i) => (
                    <MedicineCheck
                      key={draft.id}
                      draft={draft}
                      title={draftTitle(t, draft, i + 1)}
                      confirm={confirmFor(draft)}
                    />
                  ))}
                </View>
              ) : null}
              {notices ? (
                <NoticePanel
                  notices={notices}
                  saving={saving}
                  onGoBack={() => setNotices(null)}
                  onSaveAnyway={() => save(true)}
                />
              ) : null}
            </>
          )}
        </>
      ) : null}
    </Screen>
  );
}

/** One medicine on step 2, with × to remove it when there is more than one. */
function MedicineCard({
  number,
  draft,
  canRemove,
  onChange,
  onRemove,
}: {
  number: number;
  draft: MedicineDraft;
  canRemove: boolean;
  onChange: (draft: MedicineDraft) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [confirming, setConfirming] = useState(false);
  const title = draftTitle(t, draft, number);
  return (
    <Card style={styles.card}>
      {confirming ? (
        <ConfirmDialog
          question={t('newPrescription.removeMedicine', { title })}
          detail={t('newPrescription.removeMedicineDetail')}
          confirmLabel={t('removable.remove')}
          tone="danger"
          onConfirm={() => {
            setConfirming(false);
            onRemove();
          }}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
      <View style={styles.cardHeader}>
        <MedicineIcon id={draft.id} />
        <ThemedText type="cardName" accessibilityRole="header" style={styles.flex}>
          {title}
        </ThemedText>
        {canRemove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('removable.removeLabel', { label: title })}
            onPress={() => setConfirming(true)}
            style={({ pressed }) => [
              styles.removeButton,
              { backgroundColor: theme.dangerSoft },
              pressed && styles.pressed,
            ]}>
            <Icon name="close" size={22} color={theme.dangerText} />
          </Pressable>
        ) : null}
      </View>
      <MedicineBasicsFields draft={draft} onChange={onChange} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  center: {
    textAlign: 'center',
  },
  sectionTitle: {
    marginTop: Spacing.two,
  },
  photoHelp: {
    gap: Spacing.two,
  },
  card: {
    gap: Spacing.three,
    padding: Spacing.gutter,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  removeButton: {
    width: MinTapTarget,
    height: MinTapTarget,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medicineHeader: {
    paddingVertical: Spacing.one,
  },
  all: {
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});
