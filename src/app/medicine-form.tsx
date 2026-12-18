import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
import { ChoiceButtons } from '@/components/choice-buttons';
import { FormError } from '@/components/form-error';
import { RemovableChip } from '@/components/removable-chip';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { formatTime, toLocalIsoDate, withFoodLabel } from '@/data/format';
import { isValidIsoDate, parseTimeInput } from '@/data/schedule';
import type { Medicine, MedicineInput, WithFood } from '@/data/types';
import { useTheme } from '@/hooks/use-theme';

const FOOD_OPTIONS: { value: WithFood; label: string }[] = (
  ['before', 'after', 'with', 'any'] as const
).map((value) => ({ value, label: withFoodLabel(value) }));

const LENGTH_OPTIONS = [
  { value: 'days', label: 'Number of days' },
  { value: 'ongoing', label: 'Ongoing' },
] as const;

/** Quick picks so most people never need to type a time. */
const COMMON_TIMES = ['08:00', '14:00', '21:00'];

const MAX_TIMES = 6;
const MAX_DAYS = 3650;

const timeLabel = (time: string) => formatTime(`0000-00-00T${time}`);

function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Add a medicine (no id), or edit or delete one of your own (?id=...). */
export default function MedicineFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const me = useCurrentUser();
  const { medicines, loaded } = useFamilyData();

  if (!id) return <MedicineForm />;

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
  return <MedicineForm key={medicine.id} medicine={medicine} />;
}

function MedicineForm({ medicine }: { medicine?: Medicine }) {
  const theme = useTheme();
  const { saveMedicine, deleteMedicine } = useFamilyData();
  const editing = medicine !== undefined;

  const [name, setName] = useState(medicine?.name ?? '');
  const [strength, setStrength] = useState(medicine?.strength ?? '');
  const [times, setTimes] = useState<string[]>(medicine?.times ?? []);
  const [timeText, setTimeText] = useState('');
  const [withFood, setWithFood] = useState<WithFood>(medicine?.withFood ?? 'after');
  const [startDate, setStartDate] = useState(medicine?.startDate ?? toLocalIsoDate(new Date()));
  const [length, setLength] = useState<'days' | 'ongoing'>(
    medicine && medicine.durationDays === null ? 'ongoing' : 'days'
  );
  const [daysText, setDaysText] = useState(
    medicine?.durationDays ? String(medicine.durationDays) : '5'
  );
  const [problem, setProblem] = useState(medicine?.problem ?? '');
  const [notes, setNotes] = useState(medicine?.notes ?? '');

  const [timeError, setTimeError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const addTime = (raw: string) => {
    const time = parseTimeInput(raw);
    if (!time) {
      setTimeError('Type a time like 9:00 or 21:30.');
      return;
    }
    if (times.includes(time)) {
      setTimeError(`${timeLabel(time)} is already added.`);
      return;
    }
    if (times.length >= MAX_TIMES) {
      setTimeError(`You can add up to ${MAX_TIMES} times a day.`);
      return;
    }
    setTimes([...times, time].sort());
    setTimeText('');
    setTimeError(null);
  };

  const validate = (): MedicineInput | string => {
    if (!name.trim()) return 'Please enter the medicine name.';
    if (times.length === 0) return 'Please add at least one time to take it.';
    if (!isValidIsoDate(startDate.trim())) {
      return 'Please enter the start date as year-month-day, like 2026-12-18.';
    }
    let durationDays: number | null = null;
    if (length === 'days') {
      durationDays = Number(daysText.trim());
      if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > MAX_DAYS) {
        return 'Please enter the number of days as a whole number, like 5. Or choose Ongoing.';
      }
    }
    return {
      name: name.trim(),
      strength: strength.trim(),
      times,
      withFood,
      startDate: startDate.trim(),
      durationDays,
      problem: problem.trim(),
      notes: notes.trim(),
    };
  };

  const save = async () => {
    const result = validate();
    if (typeof result === 'string') {
      setError(result);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveMedicine(result, medicine?.id);
      close();
    } catch (e) {
      setError(dataErrorMessage(e));
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!medicine) return;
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
    <Screen title={editing ? 'Edit medicine' : 'Add medicine'}>
      <TextField
        label="Medicine name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Paracetamol"
        autoCapitalize="words"
        maxLength={80}
      />
      <TextField
        label="Strength"
        hint="Optional"
        value={strength}
        onChangeText={setStrength}
        placeholder="e.g. 500 mg"
        maxLength={40}
      />

      <View style={[styles.group, { borderColor: theme.border }]}>
        <ThemedText type="defaultBold">Times to take it</ThemedText>
        {times.length === 0 ? (
          <ThemedText themeColor="textSecondary">No times added yet.</ThemedText>
        ) : (
          times.map((time) => (
            <RemovableChip
              key={time}
              label={timeLabel(time)}
              onRemove={() => setTimes(times.filter((t) => t !== time))}
            />
          ))
        )}
        <View style={styles.quickTimes}>
          {COMMON_TIMES.filter((t) => !times.includes(t)).map((time) => (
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

      <ChoiceButtons label="Food" options={FOOD_OPTIONS} value={withFood} onChange={setWithFood} />

      <TextField
        label="Start date"
        hint="Year-month-day. Today is filled in."
        value={startDate}
        onChangeText={setStartDate}
        placeholder="2026-12-18"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />

      <ChoiceButtons
        label="How long"
        options={[...LENGTH_OPTIONS]}
        value={length}
        onChange={setLength}
      />
      {length === 'days' ? (
        <TextField
          label="Number of days"
          value={daysText}
          onChangeText={setDaysText}
          keyboardType="number-pad"
          maxLength={4}
        />
      ) : null}

      <TextField
        label="What is it for?"
        hint="Medicines for the same problem are grouped together in History"
        value={problem}
        onChangeText={setProblem}
        placeholder="e.g. Fever"
        autoCapitalize="sentences"
        maxLength={80}
      />
      <TextField
        label="Notes"
        hint="Optional"
        value={notes}
        onChangeText={setNotes}
        placeholder="e.g. Doctor said to stop if the rash comes back"
        multiline
        maxLength={1000}
      />

      <FormError message={error} />
      <BigButton
        label={editing ? 'Save changes' : 'Save medicine'}
        loading={saving}
        disabled={deleting}
        onPress={save}
      />
      <BigButton label="Cancel" variant="secondary" disabled={busy} onPress={close} />

      {editing ? (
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
      ) : null}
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
  quickTimes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  quickTime: {
    flexGrow: 1,
  },
});
