import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
import { Card } from '@/components/card';
import { FormError } from '@/components/form-error';
import { LastTimeCard } from '@/components/last-time-card';
import { HealthWarningPanel, type MedicineWarning } from '@/components/health-warning';
import { MedicineFields } from '@/components/medicine-fields';
import { PhotoChoiceButtons, PreparingPhoto } from '@/components/photo-choice-buttons';
import { PrescriptionPhotos } from '@/components/prescription-photos';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { findHealthMatches } from '@/data/health-warnings';
import { toLocalIsoDate } from '@/data/format';
import {
  newMedicineDraft,
  validateMedicineDraft,
  type MedicineDraft,
} from '@/data/medicine-draft';
import type { PhotoSource } from '@/data/prescription-photo';
import { isValidIsoDate } from '@/data/schedule';
import type { MedicineInput, PrescriptionPhoto } from '@/data/types';
import { usePhotoPicker } from '@/hooks/use-photo-picker';
import { useTheme } from '@/hooks/use-theme';

type Step = 1 | 2 | 3;

const STEP_TITLES: Record<Step, string> = {
  1: 'Prescription photo',
  2: 'Prescription details',
  3: 'Medicines',
};

/** Where the back button goes from each step. */
const BACK_LABELS: Record<Step, string> = { 1: 'Today', 2: 'Photo', 3: 'Details' };

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * Add prescription, in three steps: 1. photo (optional), 2. what it is for, doctor and
 * date, 3. one or more medicines. Save writes all of it together.
 *
 * The photo stays in this screen's state through every step, so a later AI step can read
 * `photo.base64` when moving to step 3 and fill in the medicine drafts.
 */
export default function NewPrescriptionScreen() {
  const me = useCurrentUser();
  const { createPrescription } = useFamilyData();
  const [step, setStep] = useState<Step>(1);

  // Step 1
  const [photo, setPhoto] = useState<PrescriptionPhoto | null>(null);
  const [photoSource, setPhotoSource] = useState<PhotoSource>('camera');
  const picker = usePhotoPicker();

  // Step 2
  const [problem, setProblem] = useState('');
  const [doctor, setDoctor] = useState('');
  const [date, setDate] = useState(() => toLocalIsoDate(new Date()));
  const [detailsDate, setDetailsDate] = useState<string | null>(null);

  // Step 3
  const [drafts, setDraftsState] = useState<MedicineDraft[]>([]);
  // Set when a medicine matches an allergy or flagged medicine; saving then needs a second tap.
  const [warnings, setWarnings] = useState<MedicineWarning[] | null>(null);
  const setDrafts = (next: MedicineDraft[]) => {
    setDraftsState(next);
    setWarnings(null);
  };

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const goTo = (next: Step) => {
    setError(null);
    setWarnings(null);
    setStep(next);
  };

  // Android's back button goes to the previous step instead of closing everything.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 1 || saving) return false;
      setError(null);
      setWarnings(null);
      setStep((s) => (s === 3 ? 2 : 1));
      return true;
    });
    return () => subscription.remove();
  }, [step, saving]);

  const takeOrChoose = async (source: PhotoSource) => {
    const picked = await picker.pick(source);
    if (picked) {
      setPhoto(picked);
      setPhotoSource(source);
    }
  };

  const detailsDone = () => {
    if (!problem.trim()) {
      setError('Please say what it is for, e.g. Fever.');
      return;
    }
    const day = date.trim();
    if (!isValidIsoDate(day)) {
      setError('Please enter the date as year-month-day, like 2026-12-18.');
      return;
    }
    if (drafts.length === 0) {
      // A later AI step can read the photo here and pass its guesses to newMedicineDraft().
      setDrafts([newMedicineDraft({ startDate: day })]);
    } else if (detailsDate && detailsDate !== day) {
      // The date changed: move medicines that started on the old date to the new one.
      setDrafts(drafts.map((d) => (d.startDate === detailsDate ? { ...d, startDate: day } : d)));
    }
    setDetailsDate(day);
    goTo(3);
  };

  const save = async (confirmed: boolean) => {
    const medicines: MedicineInput[] = [];
    for (const draft of drafts) {
      const result = validateMedicineDraft(draft);
      if (typeof result === 'string') {
        setError(drafts.length > 1 ? `Medicine ${drafts.indexOf(draft) + 1}: ${result}` : result);
        return;
      }
      medicines.push({ ...result, problem: problem.trim() });
    }
    if (medicines.length === 0) {
      setError('Please add at least one medicine.');
      return;
    }
    setError(null);
    const found = medicines
      .map((m) => ({
        medicineName: m.name,
        matches: findHealthMatches(m.name, me.allergies, me.flaggedMedicines),
      }))
      .filter((w) => w.matches.length > 0);
    if (found.length > 0 && !confirmed) {
      setWarnings(found);
      return;
    }
    setSaving(true);
    try {
      await createPrescription(
        { problem: problem.trim(), doctor: doctor.trim(), date: date.trim() },
        medicines,
        photo
      );
      close();
    } catch (e) {
      setError(dataErrorMessage(e));
      setSaving(false);
    }
  };

  return (
    <Screen
      title="Add prescription"
      subtitle={`Step ${step} of 3: ${STEP_TITLES[step]}`}
      header={<StepBar step={step} />}
      back={{
        label: BACK_LABELS[step],
        onPress: step === 1 ? close : () => goTo(step === 3 ? 2 : 1),
      }}>
      {step === 1 ? (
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
                  <BigButton
                    label="Retake"
                    variant="secondary"
                    loading={picker.preparing}
                    onPress={() => takeOrChoose(photoSource)}
                  />
                </View>
                <View style={styles.flex}>
                  <BigButton
                    label="Remove"
                    variant="danger"
                    disabled={picker.preparing}
                    onPress={() => setPhoto(null)}
                  />
                </View>
              </View>
              <FormError message={picker.error} />
              <BigButton label="Next" disabled={picker.preparing} onPress={() => goTo(2)} />
            </>
          ) : (
            <>
              {picker.preparing ? <PreparingPhoto /> : null}
              <PhotoChoiceButtons disabled={picker.preparing} onChoose={takeOrChoose} />
              <FormError message={picker.error} />
              <BigButton
                label="Skip, no photo"
                variant="secondary"
                disabled={picker.preparing}
                onPress={() => goTo(2)}
              />
            </>
          )}
        </>
      ) : null}

      {step === 2 ? (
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
          <FormError message={error} />
          <BigButton label="Next" onPress={detailsDone} />
        </>
      ) : null}

      {step === 3 ? (
        <>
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
              onChange={(next) => setDrafts(drafts.map((d) => (d.key === draft.key ? next : d)))}
              onRemove={() => setDrafts(drafts.filter((d) => d.key !== draft.key))}
            />
          ))}

          <BigButton
            label="+ Add another medicine"
            variant="secondary"
            disabled={saving}
            onPress={() => setDrafts([...drafts, newMedicineDraft({ startDate: date.trim() })])}
          />

          <FormError message={error} />
          {warnings ? (
            <HealthWarningPanel
              warnings={warnings}
              saving={saving}
              onGoBack={() => setWarnings(null)}
              onSaveAnyway={() => save(true)}
            />
          ) : (
            <>
              <BigButton
                label={
                  drafts.length > 1
                    ? `Save prescription and ${drafts.length} medicines`
                    : 'Save prescription'
                }
                loading={saving}
                onPress={() => save(false)}
              />
              <BigButton label="Cancel" variant="secondary" disabled={saving} onPress={close} />
            </>
          )}
        </>
      ) : null}
    </Screen>
  );
}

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
  return (
    <Card style={styles.card}>
      <View style={styles.cardHeader}>
        <ThemedText type="cardName" accessibilityRole="header" style={styles.flex}>
          {draft.name.trim() || `Medicine ${number}`}
        </ThemedText>
        {canRemove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${draft.name.trim() || `medicine ${number}`}`}
            onPress={onRemove}
            style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}>
            <ThemedText type="smallBold" themeColor="dangerText">
              Remove
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
      <MedicineFields draft={draft} onChange={onChange} showProblem={false} />
    </Card>
  );
}

/** Three short bars in the header: filled up to the current step. */
function StepBar({ step }: { step: Step }) {
  const theme = useTheme();
  return (
    <View style={styles.steps} importantForAccessibility="no-hide-descendants">
      {([1, 2, 3] as const).map((n) => (
        <View
          key={n}
          style={[
            styles.stepBar,
            { backgroundColor: n <= step ? theme.headerAccent : theme.ringTrack },
          ]}
        />
      ))}
    </View>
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
  photoHelp: {
    gap: Spacing.two,
  },
  card: {
    gap: Spacing.three,
    padding: Spacing.gutter,
  },
  steps: {
    flexDirection: 'row',
    gap: Spacing.one + 2,
    marginTop: Spacing.twoHalf,
  },
  stepBar: {
    flex: 1,
    height: 6,
    borderRadius: Radius.pill,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  removeButton: {
    minHeight: MinTapTarget,
    paddingHorizontal: Spacing.two,
    justifyContent: 'center',
  },
});
