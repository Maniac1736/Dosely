import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormError } from '@/components/form-error';
import { HealthWarningPanel, type MedicineWarning } from '@/components/health-warning';
import {
  HowLongFields,
  HowOftenFields,
  MedicineBasicsFields,
  MedicineCheck,
} from '@/components/medicine-steps';
import { Screen } from '@/components/screen';
import { StepDots } from '@/components/step-dots';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { findHealthMatches } from '@/data/health-warnings';
import {
  checkBasics,
  checkHowLong,
  checkHowOften,
  draftFromMedicine,
  draftTitle,
  validateMedicineDraft,
} from '@/data/medicine-draft';
import type { Medicine } from '@/data/types';

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Edit or delete one of your own medicines (?id=...). New ones come with a prescription. */
export default function MedicineFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const me = useCurrentUser();
  const { medicines, loaded } = useFamilyData();

  // New medicines are added with a prescription.
  if (!id) return <Redirect href="/prescription-new" />;

  const medicine = medicines.find((m) => m.id === id);
  if (!medicine || medicine.ownerUid !== me.uid) {
    return (
      <Screen title="Edit medicine">
        <ThemedText themeColor="textSecondary">
          {!loaded
              ? 'Loading…'
              : medicine
                ? 'You can only change your own medicines.'
                : 'This medicine could not be found. It may have been deleted.'}
        </ThemedText>
        <Button label="Go back" variant="secondary" onPress={close} />
      </Screen>
    );
  }
  // Keyed so the form starts again from the saved values if another medicine is opened.
  return <EditMedicineForm key={medicine.id} medicine={medicine} />;
}

type EditStep = 1 | 2 | 3;
const EDIT_TITLES: Record<EditStep, string> = { 1: 'The medicine', 2: 'How often', 3: 'How long' };

/**
 * Edit a medicine in the same steps it was added with: 1. its part of "For what" (name,
 * amount, form, food, notes), 2. how often and 3. how long, with its summary and Save.
 * Next (or Save) stays at the bottom. Delete is on the first step.
 */
function EditMedicineForm({ medicine }: { medicine: Medicine }) {
  const me = useCurrentUser();
  const { saveMedicine, deleteMedicine } = useFamilyData();
  const [step, setStep] = useState<EditStep>(1);
  const [draft, setDraft] = useState(() => draftFromMedicine(medicine));
  const [error, setError] = useState<string | null>(null);
  // Set when the name matches an allergy or flagged medicine; going on needs a second tap.
  const [warnings, setWarnings] = useState<MedicineWarning[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const changeDraft = (next: typeof draft) => {
    setDraft(next);
    setWarnings(null);
  };

  const goTo = (next: EditStep) => {
    setError(null);
    setWarnings(null);
    setStep(next);
  };

  const back = () => {
    if (step === 1) close();
    else goTo((step - 1) as EditStep);
  };

  // Android's back button goes to the previous step instead of closing.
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

  const basicsDone = (confirmed: boolean) => {
    const problem = checkBasics(draft);
    if (problem) {
      setError(problem);
      return;
    }
    if (!medicine.prescriptionId && !draft.problem.trim()) {
      setError('Please say what it is for, e.g. Fever.');
      return;
    }
    const matches = findHealthMatches(draft.name.trim(), me.allergies, me.flaggedMedicines);
    if (matches.length > 0 && !confirmed) {
      setError(null);
      setWarnings([{ medicineName: draft.name.trim(), matches }]);
      return;
    }
    goTo(2);
  };

  const save = async () => {
    const result = validateMedicineDraft(draft);
    if (typeof result === 'string') {
      setError(result);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveMedicine(result, medicine.id);
      close();
    } catch (e) {
      setError(dataErrorMessage(e));
      setSaving(false);
    }
  };

  const next = () => {
    if (step === 1) {
      basicsDone(false);
      return;
    }
    if (step === 2) {
      const problem = checkHowOften(draft);
      if (problem) setError(problem);
      else goTo(3);
      return;
    }
    const problem = checkHowLong(draft);
    if (problem) setError(problem);
    else save();
  };

  const remove = async () => {
    setError(null);
    setDeleting(true);
    try {
      await deleteMedicine(medicine.id);
      close();
    } catch (e) {
      setError(dataErrorMessage(e));
      setDeleting(false);
    }
  };

  const busy = saving || deleting;

  return (
    <Screen
      title="Edit medicine"
      subtitle={`Step ${step} of 3: ${EDIT_TITLES[step]}`}
      header={<StepDots step={step} count={3} />}
      back={{ label: 'Back', onPress: back }}
      footer={
        warnings || confirmingDelete ? null : (
          <>
            <FormError message={error} />
            <Button
              label={step === 3 ? 'Save' : 'Next'}
              accessibilityLabel={step === 3 ? 'Save changes' : 'Next'}
              loading={saving}
              disabled={deleting}
              onPress={next}
            />
          </>
        )
      }>
      {step === 1 ? (
        <>
          {/* Medicines from a prescription take "what it is for" from the prescription. */}
          <MedicineBasicsFields
            draft={draft}
            onChange={changeDraft}
            showProblem={!medicine.prescriptionId}
          />
          {warnings ? (
            <HealthWarningPanel
              warnings={warnings}
              saving={false}
              continueLabel="Continue anyway"
              onGoBack={() => setWarnings(null)}
              onSaveAnyway={() => basicsDone(true)}
            />
          ) : null}

          {confirmingDelete ? (
            <ConfirmDialog
              question={`Delete ${medicine.name} and its dose history?`}
              detail="This cannot be undone."
              confirmLabel="Yes, delete"
              cancelLabel="Keep it"
              tone="danger"
              loading={deleting}
              disabled={saving}
              onConfirm={remove}
              onCancel={() => setConfirmingDelete(false)}
            />
          ) : (
            <View style={styles.danger}>
              <Button
                label="Delete medicine"
                variant="danger"
                disabled={busy}
                onPress={() => setConfirmingDelete(true)}
              />
            </View>
          )}
          {confirmingDelete ? <FormError message={error} /> : null}
        </>
      ) : (
        <>
          <ThemedText type="cardName" accessibilityRole="header">
            {draftTitle(draft, 1)}
          </ThemedText>
          {step === 2 ? (
            <HowOftenFields draft={draft} onChange={changeDraft} />
          ) : (
            <>
              <HowLongFields draft={draft} onChange={changeDraft} />
              <MedicineCheck draft={draft} />
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  danger: {
    marginTop: Spacing.four,
  },
});
