import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import type { Episode } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { doseTitle, formatMonthYear } from '@/data/format';
import { namesMatch } from '@/data/health-warnings';
import { MAX_OUTCOME_NOTE, OUTCOME_UI, OUTCOMES, outcomeLabel } from '@/data/outcomes';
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

const NOT_SURE = 'notSure';

/** The colour of each outcome tag: the same colours as dose status. */
const OUTCOME_TONE: Record<Outcome, ChipTone> = {
  recovered: 'success',
  partly: 'warning',
  noChange: 'neutral',
  reaction: 'danger',
};

/** "✓ Recovered", "! Had a reaction" and so on: symbol and words, not only colour. */
export function OutcomeBadge({ outcome }: { outcome: Outcome }) {
  const { t } = useTranslation();
  const ui = OUTCOME_UI[outcome];
  return <Chip label={outcomeLabel(t, outcome)} symbol={ui.symbol} tone={OUTCOME_TONE[outcome]} />;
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
  const { t } = useTranslation();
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

  const outcomeOptions = OUTCOMES.map((value) => ({ value, label: outcomeLabel(t, value) }));
  const yesNo = [
    { value: 'yes', label: t('outcome.yesFlag') },
    { value: 'no', label: t('common.no') },
  ] as { value: 'yes' | 'no'; label: string }[];
  // Medicine names can repeat in one prescription, so choices are by id.
  const medicineOptions = [
    ...episode.medicines.map((m) => ({
      value: m.id,
      label: doseTitle(m.name, strengthLabel(t, m)),
    })),
    { value: NOT_SURE, label: t('outcome.notSure') },
  ];
  const reactionMedicine = episode.medicines.find((m) => m.id === reactionTo) ?? null;
  const alreadyFlagged =
    reactionMedicine !== null &&
    me.flaggedMedicines.some((f) => namesMatch(f.name, reactionMedicine.name));
  const canFlag = outcome === 'reaction' && reactionMedicine !== null && !alreadyFlagged;

  const save = async () => {
    if (!outcome) {
      setError(t('outcome.chooseHow'));
      return;
    }
    if (outcome === 'reaction' && reactionTo === null) {
      setError(t('outcome.chooseMedicine'));
      return;
    }
    let flag: FlaggedMedicineNote | null = null;
    if (canFlag && flagIt === 'yes') {
      if (me.flaggedMedicines.length >= MAX_HEALTH_ITEMS) {
        setError(t('outcome.tooManyFlagged', { max: MAX_HEALTH_ITEMS }));
        return;
      }
      const when = t('outcome.when', {
        problem: episode.problem,
        date: formatMonthYear(t, prescription.date),
      });
      // Saved as the reason, in the language chosen now; the note stays as typed.
      flag = {
        name: reactionMedicine.name,
        reason: note.trim()
          ? t('outcome.reasonWithNote', { note: note.trim(), when })
          : t('outcome.reason', { when }),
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
        {t('outcome.question', { problem: episode.problem })}
      </ThemedText>
      {card ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('outcome.finished')}
        </ThemedText>
      ) : null}

      <ChoiceButtons
        label={t('outcome.howItWent')}
        options={outcomeOptions}
        value={outcome}
        onChange={(value) => {
          setOutcome(value);
          setError(null);
        }}
      />

      {outcome === 'reaction' ? (
        <>
          <ChoiceButtons
            label={t('outcome.whichMedicine')}
            options={medicineOptions}
            value={reactionTo}
            onChange={(value) => {
              setReactionTo(value);
              setError(null);
            }}
          />
          {alreadyFlagged ? (
            <ThemedText themeColor="textSecondary">
              {t('outcome.alreadyFlagged', { medicine: reactionMedicine.name })}
            </ThemedText>
          ) : null}
          {canFlag ? (
            <ChoiceButtons
              label={t('outcome.addFlagged', { medicine: reactionMedicine.name })}
              options={yesNo}
              value={flagIt}
              onChange={setFlagIt}
            />
          ) : null}
        </>
      ) : null}

      <TextField
        label={t('outcome.note')}
        hint={t('common.optional')}
        value={note}
        onChangeText={setNote}
        placeholder={outcome === 'reaction' ? t('outcome.placeholderReaction') : t('outcome.placeholder')}
        autoCapitalize="sentences"
        multiline
        maxLength={MAX_OUTCOME_NOTE}
      />

      <FormError message={error} />
      {/* On Today the dose card holds the screen's one large button, so this one is medium. */}
      <Button label={t('common.save')} size={card ? 'medium' : 'large'} loading={saving} onPress={save} />
      {onCancel ? (
        <Button label={t('common.cancel')} variant="secondary" disabled={saving} onPress={onCancel} />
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
