import { router, usePreventRemove } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormError } from '@/components/form-error';
import { RemovableChip } from '@/components/removable-chip';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { dataErrorMessage } from '@/data/firebase-errors';
import { hasSameText, MAX_HEALTH_ITEMS, saveProfile } from '@/data/profile-actions';
import { profileChanges, type ProfileFields } from '@/data/profile-changes';
import type { FlaggedMedicineNote } from '@/data/types';

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/profile');
}

/**
 * Edit your own name, allergies and flagged medicines. Nobody else can change them.
 * Save shows what changed and asks first; leaving with unsaved changes asks to discard them.
 */
export default function ProfileEditScreen() {
  const { t } = useTranslation();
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
    profileChanges(t, initial, { name, allergies, flaggedMedicines: flagged }).length > 0;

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
    if (!allergy) return t('profileEdit.typeAllergy');
    if (hasSameText(list, allergy)) return t('profileEdit.allergyExists', { name: allergy });
    if (list.length >= MAX_HEALTH_ITEMS) return t('profileEdit.maxAllergies', { max: MAX_HEALTH_ITEMS });
    return [...list, allergy];
  };

  const withFlagged = (
    list: FlaggedMedicineNote[],
    medicine: string,
    reason: string
  ): FlaggedMedicineNote[] | string => {
    const flagName = medicine.trim();
    if (!flagName) return t('profileEdit.typeMedicine');
    if (hasSameText(list.map((f) => f.name), flagName)) return t('profileEdit.flaggedExists', { name: flagName });
    if (list.length >= MAX_HEALTH_ITEMS) {
      return t('profileEdit.maxFlagged', { max: MAX_HEALTH_ITEMS });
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
    if (!trimmedName) return t('profileEdit.enterName');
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
    if (unique.size !== finalAllergies.length) return t('profileEdit.allergyOnce');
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
    if (profileChanges(t, initial, result).length === 0) leave();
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
    prepared && typeof prepared !== 'string' ? profileChanges(t, initial, prepared) : [];

  // Next on "Medicine name" goes to "What happened?"; Done there adds the medicine.
  const flagReasonRef = useRef<TextInputInstance>(null);

  return (
    <Screen
      title={t('profile.edit')}
      subtitle={t('profileEdit.subtitle')}
      // Shown at the top, where it is seen even after pressing back from further down.
      header={
        asking === 'discard' ? (
          <View style={styles.headerDialog}>
            <ConfirmDialog
              question={t('profileEdit.discardQuestion')}
              detail={t('profileEdit.discardDetail')}
              confirmLabel={t('profileEdit.discard')}
              cancelLabel={t('profileEdit.keepEditing')}
              tone="danger"
              onConfirm={discard}
              onCancel={keepEditing}
            />
          </View>
        ) : null
      }>
      <TextField
        label={t('profileEdit.name')}
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoComplete="name"
        returnKeyType="done"
        maxLength={60}
      />

      <Card style={styles.group}>
        <ThemedText type="section" accessibilityRole="header">
          {t('profileEdit.allergies')}
        </ThemedText>
        {allergies.length === 0 ? (
          <ThemedText themeColor="textSecondary">{t('profileEdit.noAllergies')}</ThemedText>
        ) : (
          allergies.map((allergy) => (
            <RemovableChip
              key={allergy}
              label={allergy}
              confirmQuestion={t('profileEdit.removeAllergy', { name: allergy })}
              onRemove={() => setAllergies(allergies.filter((a) => a !== allergy))}
            />
          ))
        )}
        <TextField
          label={t('profileEdit.addAllergy')}
          value={allergyText}
          onChangeText={(text) => {
            setAllergyText(text);
            setAllergyError(null);
          }}
          onSubmitEditing={addAllergy}
          placeholder={t('profileEdit.allergyPlaceholder')}
          autoCapitalize="words"
          returnKeyType="done"
          maxLength={60}
        />
        <Button label={t('profileEdit.addAllergy')} variant="secondary" onPress={addAllergy} />
        <FormError message={allergyError} />
      </Card>

      <Card style={styles.group}>
        <ThemedText type="section" accessibilityRole="header">
          {t('profileEdit.flagged')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('profileEdit.flaggedHint')}
        </ThemedText>
        {flagged.length === 0 ? (
          <ThemedText themeColor="textSecondary">{t('profileEdit.noneListed')}</ThemedText>
        ) : (
          flagged.map((f) => (
            <RemovableChip
              key={f.name}
              label={f.name}
              detail={f.reason}
              confirmQuestion={t('profileEdit.removeFlagged', { name: f.name })}
              onRemove={() => setFlagged(flagged.filter((x) => x.name !== f.name))}
            />
          ))
        )}
        <TextField
          label={t('medicineSteps.name')}
          value={flagName}
          onChangeText={(text) => {
            setFlagName(text);
            setFlagError(null);
          }}
          placeholder={t('profileEdit.flaggedPlaceholder')}
          autoCapitalize="words"
          maxLength={60}
          next={flagReasonRef}
        />
        <TextField
          ref={flagReasonRef}
          label={t('skip.whatHappened')}
          hint={t('profileEdit.reasonHint')}
          value={flagReason}
          onChangeText={setFlagReason}
          onSubmitEditing={addFlagged}
          placeholder={t('profileEdit.reasonPlaceholder')}
          returnKeyType="done"
          maxLength={120}
        />
        <Button label={t('profileEdit.addFlagged')} variant="secondary" onPress={addFlagged} />
        <FormError message={flagError} />
      </Card>

      <FormError message={error} />
      {asking === 'save' ? (
        <ConfirmDialog
          question={t('profileEdit.saveQuestion')}
          confirmLabel={t('common.save')}
          cancelLabel={t('nickname.goBack')}
          loading={saving}
          error={error}
          onConfirm={confirmSave}
          onCancel={() => setAsking(null)}>
          {summary.map((line) => (
            <ThemedText key={line}>{line}</ThemedText>
          ))}
        </ConfirmDialog>
      ) : (
        <>
          <Button label={t('common.save')} onPress={save} />
          <Button label={t('common.cancel')} variant="secondary" onPress={cancel} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerDialog: {
    marginTop: Spacing.three,
  },
  group: {
    gap: Spacing.twoHalf,
    padding: Spacing.gutter,
  },
});
