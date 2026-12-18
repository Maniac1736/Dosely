import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
import { FormError } from '@/components/form-error';
import { MedicineFields } from '@/components/medicine-fields';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { draftFromMedicine, validateMedicineDraft } from '@/data/medicine-draft';
import type { Medicine } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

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
        <BigButton label="Go back" variant="secondary" onPress={close} />
      </Screen>
    );
  }
  // Keyed so the form starts again from the saved values if another medicine is opened.
  return <EditMedicineForm key={medicine.id} medicine={medicine} />;
}

function EditMedicineForm({ medicine }: { medicine: Medicine }) {
  const theme = useTheme();
  const { saveMedicine, deleteMedicine } = useFamilyData();
  const [draft, setDraft] = useState(() => draftFromMedicine(medicine));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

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
    <Screen title="Edit medicine">
      {/* Medicines from a prescription take "what it is for" from the prescription. */}
      <MedicineFields draft={draft} onChange={setDraft} showProblem={!medicine.prescriptionId} />

      <FormError message={error} />
      <BigButton label="Save changes" loading={saving} disabled={deleting} onPress={save} />
      <BigButton label="Cancel" variant="secondary" disabled={busy} onPress={close} />

      <View style={[styles.group, { borderColor: theme.border }]}>
        {confirmingDelete ? (
          <>
            <ThemedText type="defaultBold">
              Delete {medicine.name} and its dose history? This cannot be undone.
            </ThemedText>
            <BigButton
              label="Yes, delete"
              variant="danger"
              loading={deleting}
              disabled={saving}
              onPress={remove}
            />
            <BigButton
              label="Keep it"
              variant="secondary"
              disabled={busy}
              onPress={() => setConfirmingDelete(false)}
            />
          </>
        ) : (
          <BigButton
            label="Delete medicine"
            variant="danger"
            disabled={busy}
            onPress={() => setConfirmingDelete(true)}
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1.5,
  },
});
