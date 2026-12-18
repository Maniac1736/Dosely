import { router, usePreventRemove } from 'expo-router';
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
import { profileChanges, type ProfileFields } from '@/data/profile-changes';
import type { FlaggedMedicineNote } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/profile');
}

/**
 * Edit your own name, allergies and flagged medicines. Nobody else can change them.
 * Save shows what changed and asks first; leaving with unsaved changes asks to discard them.
 */
export default function ProfileEditScreen() {
  const theme = useTheme();
  const me = useCurrentUser();
  // The profile as it was when editing started, to see what changed.
  const [initial] = useState<ProfileFields>(() => ({
    name: me.name,
    allergies: me.allergies,
    flaggedMedicines: me.flaggedMedicines,
  }));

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
  const [asking, setAsking] = useState<'save' | 'discard' | null>(null);
  // Set when leaving on purpose (saved, nothing changed, or discarded), so it is not stopped.
  const [leaving, setLeaving] = useState(false);
  // The blocked back navigation, to carry on with if the user discards.
  const [blockedLeave, setBlockedLeave] = useState<(() => void) | null>(null);

  const typedButNotAdded =
    allergyText.trim() !== '' || flagName.trim() !== '' || flagReason.trim() !== '';
  const unsaved =
    typedButNotAdded ||
    profileChanges(initial, { name, allergies, flaggedMedicines: flagged }).length > 0;

  // Back button, swipe down or browser back with unsaved changes: ask first.
  const disablePrevention = usePreventRemove(unsaved && !leaving, ({ repeat }) => {
    setBlockedLeave(() => repeat);
    setAsking('discard');
  });

  const leave = () => {
    setLeaving(true);
    disablePrevention();
    close();
  };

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

  /** The profile to save, including anything typed but not added yet, or an error. */
  const prepare = (): ProfileFields | string => {
    const trimmedName = name.trim();
    if (!trimmedName) return 'Please enter your name.';
    // Something typed but not added yet is saved too, so it is not lost.
    let finalAllergies = allergies;
    if (allergyText.trim()) {
      const result = withAllergy(allergies, allergyText);
      if (typeof result === 'string') return result;
      finalAllergies = result;
    }
    let finalFlagged = flagged;
    if (flagName.trim()) {
      const result = withFlagged(flagged, flagName, flagReason);
      if (typeof result === 'string') return result;
      finalFlagged = result;
    }
    const unique = new Set(finalAllergies.map((a) => a.trim().toLowerCase()));
    if (unique.size !== finalAllergies.length) return 'Each allergy can only be listed once.';
    return { name: trimmedName, allergies: finalAllergies, flaggedMedicines: finalFlagged };
  };

  /** Save: nothing changed → just close; otherwise ask first, with a summary. */
  const save = () => {
    const result = prepare();
    if (typeof result === 'string') {
      setError(result);
      return;
    }
    setError(null);
    if (profileChanges(initial, result).length === 0) leave();
    else setAsking('save');
  };

  const confirmSave = async () => {
    // Worked out again here, so it always saves what the summary shows.
    const result = prepare();
    if (typeof result === 'string') {
      setError(result);
      setAsking(null);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveProfile(me.uid, result);
      leave();
    } catch (e) {
      setError(dataErrorMessage(e));
      setSaving(false);
    }
  };

  const cancel = () => {
    if (unsaved) {
      setBlockedLeave(null);
      setAsking('discard');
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

  const keepEditing = () => {
    setBlockedLeave(null);
    setAsking(null);
  };

  const prepared = asking === 'save' ? prepare() : null;
  const summary =
    prepared && typeof prepared !== 'string' ? profileChanges(initial, prepared) : [];

  const groupStyle = [styles.group, { borderColor: theme.border }];

  return (
    <Screen
      title="Edit profile"
      subtitle="Your family can see this, to help in an emergency."
      // Shown at the top, where it is seen even after pressing back from further down.
      header={
        asking === 'discard' ? (
          <View
            style={[styles.panel, { backgroundColor: theme.dangerSoft, borderColor: theme.danger }]}
            accessibilityLiveRegion="polite">
            <ThemedText type="defaultBold">Discard changes?</ThemedText>
            <ThemedText>Your changes to your profile will not be saved.</ThemedText>
            <BigButton label="Discard" variant="danger" onPress={discard} />
            <BigButton label="Keep editing" variant="secondary" onPress={keepEditing} />
          </View>
        ) : null
      }>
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
              confirmQuestion={`Remove the allergy ${allergy}?`}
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
              confirmQuestion={`Remove ${f.name} from your flagged medicines?`}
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
      {asking === 'save' ? (
        <View
          style={[
            styles.panel,
            { backgroundColor: theme.tintSoft, borderColor: theme.tint, borderLeftColor: theme.tint },
          ]}
          accessibilityLiveRegion="polite">
          <ThemedText type="defaultBold">Save changes to your profile?</ThemedText>
          {summary.map((line) => (
            <ThemedText key={line}>{line}</ThemedText>
          ))}
          <BigButton label="Save" loading={saving} onPress={confirmSave} />
          <BigButton
            label="Go back"
            variant="secondary"
            disabled={saving}
            onPress={() => setAsking(null)}
          />
        </View>
      ) : (
        <>
          <BigButton label="Save" onPress={save} />
          <BigButton label="Cancel" variant="secondary" onPress={cancel} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1,
    borderLeftWidth: 6,
  },
  group: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1,
  },
});
