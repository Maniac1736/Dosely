import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { FormError } from '@/components/form-error';
import { HealthWarningPanel, type MedicineWarning } from '@/components/health-warning';
import { NoticePanel, type MedicineNotices } from '@/components/notice-panel';
import { useMedicineActions } from '@/components/medicine-actions';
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
import { canStop } from '@/data/delete';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { toLocalIsoDate } from '@/data/format';
import { findHealthMatches } from '@/data/health-warnings';
import {
  checkBasics,
  checkHowLong,
  checkHowOften,
  draftFromMedicine,
  draftTitle,
  validateMedicineDraft,
} from '@/data/medicine-draft';
import { draftNotices } from '@/data/medicine-notices';
import { isoDateOf } from '@/data/schedule';
import type { Medicine } from '@/data/types';
import { useNow } from '@/hooks/use-now';

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Edit or delete one of your own medicines (?id=...). New ones come with a prescription. */
export default function MedicineFormScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const me = useCurrentUser();
  const { medicines, loaded } = useFamilyData();

  // New medicines are added with a prescription.
  if (!id) return <Redirect href="/prescription-new" />;

  const medicine = medicines.find((m) => m.id === id);
  if (!medicine || medicine.ownerUid !== me.uid) {
    return (
      <Screen title={t('medicineForm.title')}>
        <ThemedText themeColor="textSecondary">
          {!loaded
            ? t('common.loading')
            : medicine
              ? t('medicineForm.notYours')
              : t('medicineForm.notFound')}
        </ThemedText>
        <Button label={t('nickname.goBack')} variant="secondary" onPress={close} />
      </Screen>
    );
  }
  // Keyed so the form starts again from the saved values if another medicine is opened.
  return <EditMedicineForm key={medicine.id} medicine={medicine} />;
}

type EditStep = 1 | 2 | 3;

/**
 * Edit a medicine in the same steps it was added with: 1. its part of "For what" (name,
 * amount, food, notes), 2. how often and 3. how long, with its summary and Save.
 * Next (or Save) stays at the bottom. Delete is on the first step.
 */
function EditMedicineForm({ medicine }: { medicine: Medicine }) {
  const { t } = useTranslation();
  const me = useCurrentUser();
  const { saveMedicine, medicines } = useFamilyData();
  const [step, setStep] = useState<EditStep>(1);
  const [draft, setDraft] = useState(() => draftFromMedicine(medicine));
  const [error, setError] = useState<string | null>(null);
  // Set when the name matches an allergy or flagged medicine; going on needs a second tap.
  const [warnings, setWarnings] = useState<MedicineWarning[] | null>(null);
  // Set when a change is unusual, like two times 2 minutes apart; saving needs a second tap.
  const [notices, setNotices] = useState<MedicineNotices[] | null>(null);
  const [saving, setSaving] = useState(false);
  // Stop taking and Delete ask in a sheet, then close the form.
  const actions = useMedicineActions({ onDone: () => close(), showEdit: false });
  const stoppable = canStop(medicine, isoDateOf(useNow()));

  const changeDraft = (next: typeof draft) => {
    setDraft(next);
    setWarnings(null);
    setNotices(null);
  };

  const goTo = (next: EditStep) => {
    setError(null);
    setWarnings(null);
    setNotices(null);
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
      setNotices(null);
      setStep((s) => (s === 3 ? 2 : 1));
      return true;
    });
    return () => subscription.remove();
  }, [step, saving]);

  const basicsDone = (confirmed: boolean) => {
    const matches = findHealthMatches(draft.name.trim(), me.allergies, me.flaggedMedicines);
    if (matches.length > 0 && !confirmed) {
      setError(null);
      setWarnings([{ medicineName: draft.name.trim(), matches }]);
      return;
    }
    goTo(2);
  };

  const save = async (checked: boolean) => {
    const result = validateMedicineDraft(t, draft);
    if (typeof result === 'string') {
      setError(result);
      return;
    }
    if (!checked) {
      // Only what this edit makes unusual: an old start date or a 3 AM dose already saved
      // is not asked about again on every save.
      const today = toLocalIsoDate(new Date());
      const mine = medicines.filter((m) => m.ownerUid === me.uid);
      const before = new Set(draftNotices(t, draftFromMedicine(medicine), mine, today));
      const lines = draftNotices(t, draft, mine, today).filter((line) => !before.has(line));
      if (lines.length > 0) {
        setError(null);
        setNotices([{ medicineName: draft.name.trim(), lines }]);
        return;
      }
    }
    setNotices(null);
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
    if (step === 2) goTo(3);
    else save(false);
  };

  // Without a prescription, "What is it for?" is asked here, and it is required.
  const needsProblem = !medicine.prescriptionId && !draft.problem.trim();
  const missing = step === 1
      ? (checkBasics(t, draft) ?? (needsProblem ? t('medicineCheck.problem') : null))
      : step === 2
        ? checkHowOften(t, draft)
        : checkHowLong(t, draft);

  return (
    <Screen
      title={t('medicineForm.title')}
      subtitle={t('medicineForm.stepOf', { step, count: 3, name: t(`medicineForm.steps.${step}`) })}
      header={<StepDots step={step} count={3} />}
      back={{ label: t('common.back'), onPress: back }}
      footer={
        warnings || notices ? null : (
          <>
            <FormError message={error} />
            <Button
              label={step === 3 ? t('common.save') : t('intro.next')}
              accessibilityLabel={step === 3 ? t('medicineForm.saveChanges') : t('intro.next')}
              loading={saving}
              disabled={!!missing}
              disabledReason={missing ?? undefined}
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
              continueLabel={t('medicineForm.continueAnyway')}
              onGoBack={() => setWarnings(null)}
              onSaveAnyway={() => basicsDone(true)}
            />
          ) : null}

          <View style={styles.danger}>
            {stoppable ? (
              <Button
                label={t('medicineActions.stop')}
                icon="stop"
                variant="secondary"
                disabled={saving}
                onPress={() => actions.open(medicine, 'stop')}
              />
            ) : null}
            <Button
              label={t('medicineForm.delete')}
              icon="trash"
              variant="danger"
              disabled={saving}
              onPress={() => actions.open(medicine, 'delete')}
            />
          </View>
          {actions.sheet}
        </>
      ) : (
        <>
          <ThemedText type="cardName" accessibilityRole="header">
            {draftTitle(t, draft, 1)}
          </ThemedText>
          {step === 2 ? (
            <HowOftenFields draft={draft} onChange={changeDraft} />
          ) : (
            <>
              <HowLongFields draft={draft} onChange={changeDraft} />
              <MedicineCheck draft={draft} />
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
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  danger: {
    gap: Spacing.two,
    marginTop: Spacing.four,
  },
});
