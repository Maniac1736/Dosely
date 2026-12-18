import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { formatTime, withFoodLabel } from '@/data/format';
import { MAX_TIMES, type MedicineDraft } from '@/data/medicine-draft';
import { parseTimeInput } from '@/data/schedule';
import type { WithFood } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

import { BigButton } from './big-button';
import { ChoiceButtons } from './choice-buttons';
import { FormError } from './form-error';
import { RemovableChip } from './removable-chip';
import { TextField } from './text-field';
import { ThemedText } from './themed-text';

const FOOD_OPTIONS: { value: WithFood; label: string }[] = (
  ['before', 'after', 'with', 'any'] as const
).map((value) => ({ value, label: withFoodLabel(value) }));

const LENGTH_OPTIONS: { value: MedicineDraft['length']; label: string }[] = [
  { value: 'days', label: 'Number of days' },
  { value: 'ongoing', label: 'Ongoing' },
];

/** Quick picks so most people never need to type a time. */
const COMMON_TIMES = ['08:00', '14:00', '21:00'];

const timeLabel = (time: string) => formatTime(`0000-00-00T${time}`);

type MedicineFieldsProps = {
  draft: MedicineDraft;
  onChange: (draft: MedicineDraft) => void;
  /** Hidden when the prescription already says what it is for. */
  showProblem?: boolean;
};

/** Name, strength, times, food, start date, how long, notes. Used to add and to edit. */
export function MedicineFields({ draft, onChange, showProblem = true }: MedicineFieldsProps) {
  const theme = useTheme();
  const [timeText, setTimeText] = useState('');
  const [timeError, setTimeError] = useState<string | null>(null);
  const set = (fields: Partial<MedicineDraft>) => onChange({ ...draft, ...fields });

  const addTime = (raw: string) => {
    const time = parseTimeInput(raw);
    if (!time) {
      setTimeError('Type a time like 9:00 or 21:30.');
      return;
    }
    if (draft.times.includes(time)) {
      setTimeError(`${timeLabel(time)} is already added.`);
      return;
    }
    if (draft.times.length >= MAX_TIMES) {
      setTimeError(`You can add up to ${MAX_TIMES} times a day.`);
      return;
    }
    set({ times: [...draft.times, time].sort() });
    setTimeText('');
    setTimeError(null);
  };

  return (
    <>
      <TextField
        label="Medicine name"
        value={draft.name}
        onChangeText={(name) => set({ name })}
        placeholder="e.g. Paracetamol"
        autoCapitalize="words"
        maxLength={80}
      />
      <TextField
        label="Strength"
        hint="Optional"
        value={draft.strength}
        onChangeText={(strength) => set({ strength })}
        placeholder="e.g. 500 mg"
        maxLength={40}
      />

      <View style={[styles.group, { borderColor: theme.border }]}>
        <ThemedText type="defaultBold">Times to take it</ThemedText>
        {draft.times.length === 0 ? (
          <ThemedText themeColor="textSecondary">No times added yet.</ThemedText>
        ) : (
          draft.times.map((time) => (
            <RemovableChip
              key={time}
              label={timeLabel(time)}
              onRemove={() => set({ times: draft.times.filter((t) => t !== time) })}
            />
          ))
        )}
        <View style={styles.quickTimes}>
          {COMMON_TIMES.filter((t) => !draft.times.includes(t)).map((time) => (
            <View key={time} style={styles.quickTime}>
              <BigButton
                label={`+ ${timeLabel(time)}`}
                variant="secondary"
                onPress={() => addTime(time)}
              />
            </View>
          ))}
        </View>
        <TextField
          label="Another time"
          hint="Type a time like 9:00 or 21:30, then tap Add time"
          value={timeText}
          onChangeText={(text) => {
            setTimeText(text);
            setTimeError(null);
          }}
          onSubmitEditing={() => addTime(timeText)}
          placeholder="e.g. 7:30 or 7:30 pm"
          returnKeyType="done"
          maxLength={10}
        />
        <BigButton label="Add time" variant="secondary" onPress={() => addTime(timeText)} />
        <FormError message={timeError} />
      </View>

      <ChoiceButtons
        label="Food"
        options={FOOD_OPTIONS}
        value={draft.withFood}
        onChange={(withFood) => set({ withFood })}
      />

      <TextField
        label="Start date"
        hint="Year-month-day"
        value={draft.startDate}
        onChangeText={(startDate) => set({ startDate })}
        placeholder="2026-12-18"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />

      <ChoiceButtons
        label="How long"
        options={LENGTH_OPTIONS}
        value={draft.length}
        onChange={(length) => set({ length })}
      />
      {draft.length === 'days' ? (
        <TextField
          label="Number of days"
          value={draft.daysText}
          onChangeText={(daysText) => set({ daysText })}
          keyboardType="number-pad"
          maxLength={4}
        />
      ) : null}

      {showProblem ? (
        <TextField
          label="What is it for?"
          hint="Medicines for the same problem are grouped together in History"
          value={draft.problem}
          onChangeText={(problem) => set({ problem })}
          placeholder="e.g. Fever"
          autoCapitalize="sentences"
          maxLength={80}
        />
      ) : null}
      <TextField
        label="Notes"
        hint="Optional"
        value={draft.notes}
        onChangeText={(notes) => set({ notes })}
        placeholder="e.g. Stop if the rash comes back"
        multiline
        maxLength={1000}
      />
    </>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 1.5,
  },
  quickTimes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  quickTime: {
    flexGrow: 1,
  },
});
