import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import type { Episode } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { formatMonthYear } from '@/data/format';
import { namesMatch } from '@/data/health-warnings';
import { MAX_OUTCOME_NOTE, OUTCOME_UI, OUTCOMES } from '@/data/outcomes';
import { MAX_HEALTH_ITEMS } from '@/data/profile-actions';
import { strengthLabel } from '@/data/schedule';
import type { FlaggedMedicineNote, Outcome, Prescription } from '@/data/types';

import { Button } from './button';
import { Card } from './card';
import { ChoiceButtons } from './choice-buttons';
import { Chip, type ChipTone } from './chip';
import { FormError } from './form-error';
import { TextField } from './text-field';
import { ThemedText } from './themed-text';

const OUTCOME_OPTIONS = OUTCOMES.map((value) => ({ value, label: OUTCOME_UI[value].label }));
const NOT_SURE = 'notSure';
const YES_NO = [
  { value: 'yes', label: 'Yes, flag it' },
  { value: 'no', label: 'No' },
] as const;

/** The colour of each outcome tag: the same colours as dose status. */
const OUTCOME_TONE: Record<Outcome, ChipTone> = {
  recovered: 'success',
  partly: 'warning',
  noChange: 'neutral',
  reaction: 'danger',
};

/** "✓ Recovered", "! Had a reaction" and so on: symbol and words, not only colour. */
export function OutcomeBadge({ outcome }: { outcome: Outcome }) {
  const ui = OUTCOME_UI[outcome];
  return <Chip label={ui.label} symbol={ui.symbol} tone={OUTCOME_TONE[outcome]} />;
}

type OutcomeFormProps = {
  episode: Episode & { prescription: Prescription };
  /** Shown in a card on Today; in History it sits inside a section. */
  card?: boolean;
  /** Called after saving, and by "Cancel" when given. */
  onDone?: () => void;
  onCancel?: () => void;
};

/**
 * "How did your Fever treatment go?" Recovered / Partly better / No change / Had a
 * reaction, with an optional note. After a reaction it asks which medicine and offers to
 * add it to the user's flagged medicines with the note.
 */
export function OutcomeForm({ episode, card = false, onDone, onCancel }: OutcomeFormProps) {
  const me = useCurrentUser();
  const { saveOutcome } = useFamilyData();
  const { prescription } = episode;

  const [outcome, setOutcome] = useState<Outcome | null>(prescription.outcome);
  const [note, setNote] = useState(prescription.outcomeNote);
  // A medicine id, NOT_SURE, or null while not chosen.
  const [reactionTo, setReactionTo] = useState<string | null>(() => {
    if (prescription.outcome !== 'reaction') return null;
    const id = episode.medicines.find((m) => m.name === prescription.reactionMedicine)?.id;
    return id ?? NOT_SURE;
  });
  const [flagIt, setFlagIt] = useState<'yes' | 'no'>('yes');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Medicine names can repeat in one prescription, so choices are by id.
  const medicineOptions = [
    ...episode.medicines.map((m) => ({
      value: m.id,
      label: [m.name, strengthLabel(m)].filter(Boolean).join(' '),
    })),
    { value: NOT_SURE, label: 'Not sure' },
  ];
  const reactionMedicine = episode.medicines.find((m) => m.id === reactionTo) ?? null;
  const alreadyFlagged =
    reactionMedicine !== null &&
    me.flaggedMedicines.some((f) => namesMatch(f.name, reactionMedicine.name));
  const canFlag = outcome === 'reaction' && reactionMedicine !== null && !alreadyFlagged;

  const save = async () => {
    if (!outcome) {
      setError('Please choose how it went.');
      return;
    }
    if (outcome === 'reaction' && reactionTo === null) {
      setError('Please choose which medicine caused it, or "Not sure".');
      return;
    }
    let flag: FlaggedMedicineNote | null = null;
    if (canFlag && flagIt === 'yes') {
      if (me.flaggedMedicines.length >= MAX_HEALTH_ITEMS) {
        setError(
          `You already have ${MAX_HEALTH_ITEMS} flagged medicines. Choose "No", or remove one in Edit profile first.`
        );
        return;
      }
      const when = `${episode.problem}, ${formatMonthYear(prescription.date)}`;
      flag = {
        name: reactionMedicine.name,
        reason: note.trim() ? `${note.trim()} (${when})` : `Reaction during treatment for ${when}`,
      };
    }
    setError(null);
    setSaving(true);
    try {
      await saveOutcome(
        prescription.id,
        { outcome, note, reactionMedicine: reactionMedicine?.name ?? '' },
        flag
      );
      setSaving(false);
      onDone?.();
    } catch (e) {
      setError(dataErrorMessage(e));
      setSaving(false);
    }
  };

  const form = (
    <>
      <ThemedText type="section" accessibilityRole="header">
        How did your {episode.problem} treatment go?
      </ThemedText>
      {card ? (
        <ThemedText type="small" themeColor="textSecondary">
          The course has finished. Your answer is saved in History for next time.
        </ThemedText>
      ) : null}

      <ChoiceButtons
        label="How it went"
        options={OUTCOME_OPTIONS}
        value={outcome}
        onChange={(value) => {
          setOutcome(value);
          setError(null);
        }}
      />

      {outcome === 'reaction' ? (
        <>
          <ChoiceButtons
            label="Which medicine caused it?"
            options={medicineOptions}
            value={reactionTo}
            onChange={(value) => {
              setReactionTo(value);
              setError(null);
            }}
          />
          {alreadyFlagged ? (
            <ThemedText themeColor="textSecondary">
              {reactionMedicine.name} is already in your flagged medicines.
            </ThemedText>
          ) : null}
          {canFlag ? (
            <ChoiceButtons
              label={`Add ${reactionMedicine.name} to your flagged medicines, with your note?`}
              options={[...YES_NO]}
              value={flagIt}
              onChange={setFlagIt}
            />
          ) : null}
        </>
      ) : null}

      <TextField
        label="Note"
        hint="Optional"
        value={note}
        onChangeText={setNote}
        placeholder={outcome === 'reaction' ? 'e.g. Rash on day 2' : 'e.g. Fever gone by day 3'}
        autoCapitalize="sentences"
        multiline
        maxLength={MAX_OUTCOME_NOTE}
      />

      <FormError message={error} />
      <Button label="Save" loading={saving} onPress={save} />
      {onCancel ? (
        <Button label="Cancel" variant="secondary" disabled={saving} onPress={onCancel} />
      ) : null}
    </>
  );

  if (card) {
    return (
      <Card tone="soft" style={styles.card}>
        {form}
      </Card>
    );
  }
  return <View style={styles.form}>{form}</View>;
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.three,
  },
  card: {
    gap: Spacing.three,
    padding: Spacing.gutter,
  },
});
