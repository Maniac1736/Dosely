import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormError } from '@/components/form-error';
import { HealthWarningPanel, type MedicineWarning } from '@/components/health-warning';
import { Icon } from '@/components/icon';
import { LastTimeCard } from '@/components/last-time-card';
import {
  HowLongFields,
  HowOftenFields,
  MedicineBasicsFields,
  MedicineCheck,
} from '@/components/medicine-steps';
import { PhotoChoiceButtons, PreparingPhoto } from '@/components/photo-choice-buttons';
import { PrescriptionPhotos } from '@/components/prescription-photos';
import { Screen } from '@/components/screen';
import { StepDots } from '@/components/step-dots';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { toLocalIsoDate } from '@/data/format';
import { findHealthMatches } from '@/data/health-warnings';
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
import type { MedicineInput, PrescriptionPhoto } from '@/data/types';
import { usePhotoPicker } from '@/hooks/use-photo-picker';
import { useTheme } from '@/hooks/use-theme';

/**
 * Where the flow is: 1 photo, 2 what it is for and its medicines, then for each medicine
 * in turn 3 how often and 4 how long (`index` is which medicine).
 */
type Stage = { step: 1 } | { step: 2 } | { step: 3 | 4; index: number };

const STEP_TITLES = { 1: 'Photo', 2: 'For what', 3: 'How often', 4: 'How long' } as const;

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * Add prescription, in four steps with a dot for each: 1. photo (optional); 2. what it is
 * for, the doctor and date, and the medicines on it (name, amount, form, food, notes);
 * 3. how often and 4. how long, for each medicine in turn, ending with every medicine's
 * summary and Save. Next (or Save) stays at the bottom of the screen.
 *
 * The photo stays in this screen's state through every step, so a later AI step can read
 * `photo.base64` when leaving step 1 and fill in the medicine drafts.
 */
export default function NewPrescriptionScreen() {
  const me = useCurrentUser();
  const { createPrescription } = useFamilyData();
  const [stage, setStage] = useState<Stage>({ step: 1 });

  // Step 1
  const [photo, setPhoto] = useState<PrescriptionPhoto | null>(null);
  const [photoSource, setPhotoSource] = useState<PhotoSource>('camera');
  const [confirmingPhoto, setConfirmingPhoto] = useState(false);
  const picker = usePhotoPicker();

  // Step 2
  const [problem, setProblem] = useState('');
  const [doctor, setDoctor] = useState('');
  const [date, setDate] = useState(() => toLocalIsoDate(new Date()));
  const [detailsDate, setDetailsDate] = useState<string | null>(null);
  const [drafts, setDraftsState] = useState<MedicineDraft[]>(() => [newMedicineDraft()]);
  // Set when a medicine matches an allergy or flagged medicine; going on needs a second tap.
  const [warnings, setWarnings] = useState<MedicineWarning[] | null>(null);
  const setDrafts = (next: MedicineDraft[]) => {
    setDraftsState(next);
    setWarnings(null);
  };
  const changeDraft = (next: MedicineDraft) =>
    setDrafts(drafts.map((d) => (d.key === next.key ? next : d)));

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const goTo = (next: Stage) => {
    setError(null);
    setWarnings(null);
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
    }
  };

  /** Step 2 → 3: what it is for, the date, each medicine, then the allergy check. */
  const detailsDone = (confirmed: boolean) => {
    if (!problem.trim()) {
      setError('Please say what it is for, e.g. Fever.');
      return;
    }
    const day = date.trim();
    if (!isValidIsoDate(day)) {
      setError('Please enter the date as year-month-day, like 2026-12-18.');
      return;
    }
    for (const [i, draft] of drafts.entries()) {
      const problemText = checkBasics(draft);
      if (problemText) {
        setError(drafts.length > 1 ? `Medicine ${i + 1}: ${problemText}` : problemText);
        return;
      }
    }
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
    // started on the old one.
    const moved = drafts.map((d) =>
      !detailsDate || d.startDate === detailsDate ? { ...d, startDate: day } : d
    );
    setDraftsState(moved);
    setDetailsDate(day);
    goTo({ step: 3, index: 0 });
  };

  const save = async () => {
    const medicines: MedicineInput[] = [];
    for (const [i, draft] of drafts.entries()) {
      const result = validateMedicineDraft(draft);
      if (typeof result === 'string') {
        setError(drafts.length > 1 ? `Medicine ${i + 1}: ${result}` : result);
        return;
      }
      medicines.push({ ...result, problem: problem.trim() });
    }
    setError(null);
    setSaving(true);
    try {
      await createPrescription(
        { problem: problem.trim(), doctor: doctor.trim(), date: date.trim(), source: 'manual' },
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
    if (stage.step === 1) {
      goTo({ step: 2 });
      return;
    }
    if (stage.step === 2) {
      detailsDone(false);
      return;
    }
    const draft = drafts[stage.index];
    if (stage.step === 3) {
      const problemText = checkHowOften(draft);
      if (problemText) setError(problemText);
      else goTo({ step: 4, index: stage.index });
      return;
    }
    const problemText = checkHowLong(draft);
    if (problemText) {
      setError(problemText);
      return;
    }
    if (stage.index < drafts.length - 1) goTo({ step: 3, index: stage.index + 1 });
    else save();
  };

  const isLast = stage.step === 4 && stage.index === drafts.length - 1;
  const current = stage.step >= 3 && 'index' in stage ? drafts[stage.index] : null;
  const medicineHeader =
    current && 'index' in stage
      ? drafts.length > 1
        ? `Medicine ${stage.index + 1} of ${drafts.length}: ${draftTitle(current, stage.index + 1)}`
        : draftTitle(current, 1)
      : null;

  const footer = warnings ? null : (
    <>
      <FormError message={error} />
      {stage.step === 1 && !photo ? (
        <Button
          label="Skip, no photo"
          variant="secondary"
          disabled={picker.preparing}
          onPress={() => goTo({ step: 2 })}
        />
      ) : (
        <Button
          label={isLast ? 'Save' : 'Next'}
          loading={saving}
          disabled={picker.preparing}
          accessibilityLabel={
            isLast
              ? drafts.length > 1
                ? `Save prescription and ${drafts.length} medicines`
                : 'Save prescription'
              : 'Next'
          }
          onPress={next}
        />
      )}
    </>
  );

  return (
    <Screen
      title="Add prescription"
      subtitle={`Step ${stage.step} of 4: ${STEP_TITLES[stage.step]}`}
      header={<StepDots step={stage.step} count={4} />}
      back={{ label: 'Back', onPress: back }}
      footer={footer}>
      {stage.step === 1 ? (
        <>
          <ThemedText themeColor="textSecondary">
            A photo of the prescription helps you and your doctor later. You can also add it
            afterwards from History.
          </ThemedText>

          {photo ? (
            <>
              <PrescriptionPhotos photos={[photo.uri]} large />
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Button
                    label="Retake"
                    variant="secondary"
                    loading={picker.preparing}
                    onPress={() => takeOrChoose(photoSource)}
                  />
                </View>
                <View style={styles.flex}>
                  <Button
                    label="Remove"
                    variant="danger"
                    disabled={picker.preparing}
                    onPress={() => setConfirmingPhoto(true)}
                  />
                </View>
              </View>
              {confirmingPhoto ? (
                <ConfirmDialog
                  question="Remove this photo?"
                  detail="It won't be saved with the prescription. You can take another one."
                  confirmLabel="Remove"
                  tone="danger"
                  onConfirm={() => {
                    setConfirmingPhoto(false);
                    setPhoto(null);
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

      {stage.step === 2 ? (
        <>
          <TextField
            label="What is it for?"
            value={problem}
            onChangeText={setProblem}
            placeholder="e.g. Fever"
            autoCapitalize="sentences"
            maxLength={80}
          />
          <LastTimeCard problem={problem} />
          <TextField
            label="Doctor's name"
            hint="Optional"
            value={doctor}
            onChangeText={setDoctor}
            placeholder="e.g. Dr. Mehta"
            autoCapitalize="words"
            maxLength={80}
          />
          <TextField
            label="Date"
            hint="Year-month-day. Today is filled in."
            value={date}
            onChangeText={setDate}
            placeholder="2026-12-18"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />

          <ThemedText type="section" accessibilityRole="header" style={styles.sectionTitle}>
            Medicines on this prescription
          </ThemedText>
          {photo ? (
            <View style={styles.photoHelp}>
              <ThemedText type="small" themeColor="textSecondary">
                Your photo. Tap it to zoom while you type.
              </ThemedText>
              <PrescriptionPhotos photos={[photo.uri]} />
            </View>
          ) : null}
          {drafts.map((draft, index) => (
            <MedicineCard
              key={draft.key}
              number={index + 1}
              draft={draft}
              canRemove={drafts.length > 1}
              onChange={changeDraft}
              onRemove={() => setDrafts(drafts.filter((d) => d.key !== draft.key))}
            />
          ))}
          <Button
            label="+ Add another medicine"
            variant="secondary"
            onPress={() =>
              setDrafts([...drafts, newMedicineDraft({ startDate: date.trim() || undefined })])
            }
          />
          {warnings ? (
            <HealthWarningPanel
              warnings={warnings}
              saving={false}
              continueLabel="Continue anyway"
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
              {isLast && drafts.length > 1 ? null : <MedicineCheck draft={current} />}
              {isLast && drafts.length > 1 ? (
                <View style={styles.all}>
                  <ThemedText type="section" accessibilityRole="header">
                    All medicines
                  </ThemedText>
                  {drafts.map((draft, i) => (
                    <MedicineCheck key={draft.key} draft={draft} title={draftTitle(draft, i + 1)} />
                  ))}
                </View>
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
  const theme = useTheme();
  const [confirming, setConfirming] = useState(false);
  const title = draftTitle(draft, number);
  return (
    <Card style={styles.card}>
      {confirming ? (
        <ConfirmDialog
          question={`Remove ${title}?`}
          detail="It will be taken off this prescription, with what you typed for it."
          confirmLabel="Remove"
          tone="danger"
          onConfirm={() => {
            setConfirming(false);
            onRemove();
          }}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
      <View style={styles.cardHeader}>
        <ThemedText type="cardName" accessibilityRole="header" style={styles.flex}>
          {title}
        </ThemedText>
        {canRemove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${title}`}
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
