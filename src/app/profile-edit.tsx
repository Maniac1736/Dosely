import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
import { FormError } from '@/components/form-error';
import { RemovableChip } from '@/components/removable-chip';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { dataErrorMessage } from '@/data/firebase-errors';
import { hasSameText, MAX_HEALTH_ITEMS, saveProfile } from '@/data/profile-actions';
import type { FlaggedMedicineNote } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/profile');
}

/** Edit your own name, allergies and flagged medicines. Nobody else can change them. */
export default function ProfileEditScreen() {
  const theme = useTheme();
  const me = useCurrentUser();

  const [name, setName] = useState(me.name);
  const [allergies, setAllergies] = useState<string[]>(me.allergies);
  const [allergyText, setAllergyText] = useState('');
  const [allergyError, setAllergyError] = useState<string | null>(null);

  const [flagged, setFlagged] = useState<FlaggedMedicineNote[]>(me.flaggedMedicines);
  const [flagName, setFlagName] = useState('');
  const [flagReason, setFlagReason] = useState('');
  const [flagError, setFlagError] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  /** The list with the typed allergy added, or an error message. */
  const withAllergy = (list: string[], text: string): string[] | string => {
    const allergy = text.trim();
    if (!allergy) return 'Type an allergy first, e.g. Penicillin.';
    if (hasSameText(list, allergy)) return `${allergy} is already in the list.`;
    if (list.length >= MAX_HEALTH_ITEMS) return `You can list up to ${MAX_HEALTH_ITEMS} allergies.`;
    return [...list, allergy];
  };

  const withFlagged = (
    list: FlaggedMedicineNote[],
    medicine: string,
    reason: string
  ): FlaggedMedicineNote[] | string => {
    const flagName = medicine.trim();
    if (!flagName) return 'Type the medicine name first.';
    if (hasSameText(list.map((f) => f.name), flagName)) return `${flagName} is already flagged.`;
    if (list.length >= MAX_HEALTH_ITEMS) {
      return `You can flag up to ${MAX_HEALTH_ITEMS} medicines.`;
    }
    return [...list, { name: flagName, reason: reason.trim() }];
  };

  const addAllergy = () => {
    const result = withAllergy(allergies, allergyText);
    if (typeof result === 'string') {
      setAllergyError(result);
      return;
    }
    setAllergies(result);
    setAllergyText('');
    setAllergyError(null);
  };

  const addFlagged = () => {
    const result = withFlagged(flagged, flagName, flagReason);
    if (typeof result === 'string') {
      setFlagError(result);
      return;
    }
    setFlagged(result);
    setFlagName('');
    setFlagReason('');
    setFlagError(null);
  };

  const save = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter your name.');
      return;
    }
    // Something typed but not added yet is saved too, so it is not lost.
    let finalAllergies = allergies;
    if (allergyText.trim()) {
      const result = withAllergy(allergies, allergyText);
      if (typeof result === 'string') {
        setError(result);
        return;
      }
      finalAllergies = result;
    }
    let finalFlagged = flagged;
    if (flagName.trim()) {
      const result = withFlagged(flagged, flagName, flagReason);
      if (typeof result === 'string') {
        setError(result);
        return;
      }
      finalFlagged = result;
    }
    const unique = new Set(finalAllergies.map((a) => a.trim().toLowerCase()));
    if (unique.size !== finalAllergies.length) {
      setError('Each allergy can only be listed once.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await saveProfile(me.uid, {
        name: trimmedName,
        allergies: finalAllergies,
        flaggedMedicines: finalFlagged,
      });
      close();
    } catch (e) {
      setError(dataErrorMessage(e));
      setSaving(false);
    }
  };

  const groupStyle = [styles.group, { borderColor: theme.border }];

  return (
    <Screen title="Edit profile" subtitle="Your family can see this, to help in an emergency.">
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoComplete="name"
        maxLength={60}
      />

      <View style={groupStyle}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Allergies
        </ThemedText>
        {allergies.length === 0 ? (
          <ThemedText themeColor="textSecondary">No allergies listed.</ThemedText>
        ) : (
          allergies.map((allergy) => (
            <RemovableChip
              key={allergy}
              label={allergy}
              onRemove={() => setAllergies(allergies.filter((a) => a !== allergy))}
            />
          ))
        )}
        <TextField
          label="Add allergy"
          value={allergyText}
          onChangeText={(text) => {
            setAllergyText(text);
            setAllergyError(null);
          }}
          onSubmitEditing={addAllergy}
          placeholder="e.g. Penicillin"
          autoCapitalize="words"
          returnKeyType="done"
          maxLength={60}
        />
        <BigButton label="Add allergy" variant="secondary" onPress={addAllergy} />
        <FormError message={allergyError} />
      </View>

      <View style={groupStyle}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Flagged medicines
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Medicines that caused a problem before.
        </ThemedText>
        {flagged.length === 0 ? (
          <ThemedText themeColor="textSecondary">None listed.</ThemedText>
        ) : (
          flagged.map((f) => (
            <RemovableChip
              key={f.name}
              label={f.name}
              detail={f.reason}
              onRemove={() => setFlagged(flagged.filter((x) => x.name !== f.name))}
            />
          ))
        )}
        <TextField
          label="Medicine name"
          value={flagName}
          onChangeText={(text) => {
            setFlagName(text);
            setFlagError(null);
          }}
          placeholder="e.g. Amoxicillin"
          autoCapitalize="words"
          maxLength={60}
        />
        <TextField
          label="What happened?"
          hint="Optional, short"
          value={flagReason}
          onChangeText={setFlagReason}
          onSubmitEditing={addFlagged}
          placeholder="e.g. caused rash, Jul 2025"
          returnKeyType="done"
          maxLength={120}
        />
        <BigButton label="Add flagged medicine" variant="secondary" onPress={addFlagged} />
        <FormError message={flagError} />
      </View>

      <FormError message={error} />
      <BigButton label="Save" loading={saving} onPress={save} />
      <BigButton label="Cancel" variant="secondary" disabled={saving} onPress={close} />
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
