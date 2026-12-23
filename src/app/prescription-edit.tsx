import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DateField } from '@/components/date-field';
import { FormError } from '@/components/form-error';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { isValidIsoDate } from '@/data/schedule';
import type { Prescription } from '@/data/types';

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/history');
}

/**
 * Edit one of your own prescriptions (?id=...): what it was for, the doctor and the date.
 * Its medicines are changed one by one from the episode. Leaving with unsaved changes asks
 * to discard them.
 */
export default function PrescriptionEditScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const me = useCurrentUser();
  const { prescriptions, loaded } = useFamilyData();
  const prescription = prescriptions.find((p) => p.id === id);

  if (!prescription || prescription.ownerUid !== me.uid) {
    return (
      <Screen title={t('prescriptionEdit.title')} back={{ label: t('common.back'), fallbackHref: '/history' }}>
        <ThemedText themeColor="textSecondary">
          {!loaded
            ? t('common.loading')
            : prescription
              ? t('prescriptionEdit.notYours')
              : t('episode.notFound')}
        </ThemedText>
      </Screen>
    );
  }
  return <EditForm prescription={prescription} />;
}

function EditForm({ prescription }: { prescription: Prescription }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { savePrescriptionDetails } = useFamilyData();
  const doctorRef = useRef<TextInputInstance>(null);

  const [problem, setProblem] = useState(prescription.problem);
  const [doctor, setDoctor] = useState(prescription.doctor);
  const [date, setDate] = useState(prescription.date);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  // Set when leaving on purpose (saved, nothing changed, or discarded), so it is not stopped.
  const [leaving, setLeaving] = useState(false);
  const [blockedLeave, setBlockedLeave] = useState<(() => void) | null>(null);

  const changed =
    problem.trim() !== prescription.problem ||
    doctor.trim() !== prescription.doctor ||
    date !== prescription.date;

  const disablePrevention = usePreventRemove(changed && !leaving, ({ repeat }) => {
    setBlockedLeave(() => repeat);
    setAsking(true);
  });

  const leave = () => {
    setLeaving(true);
    disablePrevention();
    close();
  };

  const save = async () => {
    if (!problem.trim()) {
      setError(t('medicineCheck.problem'));
      return;
    }
    if (!isValidIsoDate(date)) {
      setError(t('prescriptionEdit.pickDate'));
      return;
    }
    if (!changed) {
      leave();
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await savePrescriptionDetails(prescription.id, { problem, doctor, date });
      toast(t('prescriptionEdit.saved', { name: problem.trim() }));
      leave();
    } catch (e) {
      setError(dataErrorMessage(e));
      setSaving(false);
    }
  };

  const cancel = () => {
    if (changed) {
      setBlockedLeave(null);
      setAsking(true);
    } else {
      leave();
    }
  };

  const discard = () => {
    setLeaving(true);
    if (blockedLeave) blockedLeave();
    else {
      disablePrevention();
      close();
    }
  };

  return (
    <Screen
      title={t('prescriptionEdit.title')}
      subtitle={t('prescriptionEdit.subtitle')}
      header={
        asking ? (
          <View style={styles.headerDialog}>
            <ConfirmDialog
              question={t('profileEdit.discardQuestion')}
              detail={t('prescriptionEdit.discardDetail')}
              confirmLabel={t('profileEdit.discard')}
              cancelLabel={t('profileEdit.keepEditing')}
              tone="danger"
              onConfirm={discard}
              onCancel={() => {
                setBlockedLeave(null);
                setAsking(false);
              }}
            />
          </View>
        ) : null
      }>
      <TextField
        label={t('medicineSteps.problem')}
        value={problem}
        onChangeText={(text) => {
          setProblem(text);
          setError(null);
        }}
        placeholder={t('medicineSteps.problemPlaceholder')}
        autoCapitalize="sentences"
        maxLength={80}
        next={doctorRef}
      />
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
      <ThemedText type="small" themeColor="textSecondary">
        {t('prescriptionEdit.medicinesNote')}
      </ThemedText>

      <FormError message={error} />
      <Button label={t('common.save')} icon="check" loading={saving} onPress={save} />
      <Button label={t('common.cancel')} variant="secondary" disabled={saving} onPress={cancel} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerDialog: {
    marginTop: Spacing.three,
  },
});
