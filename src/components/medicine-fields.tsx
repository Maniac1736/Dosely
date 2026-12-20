import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { formatTime, withFoodLabel } from '@/data/format';
import {
  MAX_INTERVAL,
  MAX_TIMES,
  draftSchedule,
  type AmountUnit,
  type MedicineDraft,
} from '@/data/medicine-draft';
import { WEEKDAY_SHORT, parseTimeInput } from '@/data/schedule';
import type { ScheduleType, WithFood } from '@/data/types';
import { SurfaceContext, useSurface } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { ChoiceButtons } from './choice-buttons';
import { Chip } from './chip';
import { FormError } from './form-error';
import { RemovableChip } from './removable-chip';
import { RepeatPreview } from './repeat-preview';
import { TextField } from './text-field';
import { ThemedText } from './themed-text';

const FOOD_OPTIONS: { value: WithFood; label: string }[] = (
  ['before', 'after', 'with', 'any'] as const
).map((value) => ({ value, label: withFoodLabel(value) }));

const UNIT_OPTIONS: { value: AmountUnit; label: string }[] = [
  { value: 'mg', label: 'mg' },
  { value: 'ml', label: 'ml' },
  { value: 'drops', label: 'drops' },
  { value: 'other', label: 'Other' },
];

const TIMING_OPTIONS: { value: MedicineDraft['timing']; label: string }[] = [
  { value: 'set', label: 'At set times' },
  { value: 'any', label: 'Any time of day' },
];

const ANY_COUNT_OPTIONS: { value: '1' | '2' | '3'; label: string }[] = [
  { value: '1', label: 'Once' },
  { value: '2', label: 'Twice' },
  { value: '3', label: '3 times' },
];

const HOW_OPTIONS: { value: ScheduleType; label: string }[] = [
  { value: 'daily', label: 'Every day' },
  { value: 'everyNDays', label: 'Every X days' },
  { value: 'weekdays', label: 'Specific days of the week' },
  { value: 'weekly', label: 'Once a week' },
  { value: 'asNeeded', label: 'Only when needed' },
];

/** Monday first, as people read a week (0 is Sunday). */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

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

/** Name, amount, times, food, start date, which days, how long, notes. Used to add and to edit. */
export function MedicineFields({ draft, onChange, showProblem = true }: MedicineFieldsProps) {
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

  const toggleWeekday = (day: number) =>
    set({
      weekdays: draft.weekdays.includes(day)
        ? draft.weekdays.filter((d) => d !== day)
        : [...draft.weekdays, day].sort(),
    });

  // What the preview shows: the typed course, or ongoing while the number of days is not valid.
  const schedule = draftSchedule(draft);
  const typedDays = Number(draft.daysText.trim());
  const durationDays =
    draft.length === 'days' && Number.isInteger(typedDays) && typedDays >= 1 ? typedDays : null;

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
      <View style={styles.amount}>
        <TextField
          label="How much"
          hint={
            draft.unit === 'other'
              ? 'Optional. Type it in words, e.g. 1 tablet or half a spoon'
              : 'Optional. mg for tablets, ml for syrups'
          }
          value={draft.amount}
          onChangeText={(amount) => set({ amount })}
          placeholder={
            draft.unit === 'other' ? 'e.g. 1 tablet' : draft.unit === 'mg' ? 'e.g. 500' : 'e.g. 5'
          }
          keyboardType={draft.unit === 'other' ? 'default' : 'decimal-pad'}
          maxLength={draft.unit === 'other' ? 40 : 8}
        />
        <ChoiceButtons
          label="Unit"
          options={UNIT_OPTIONS}
          value={draft.unit}
          onChange={(unit) => set({ unit })}
        />
      </View>

      <FieldGroup>
        <ChoiceButtons
          label="When to take it"
          options={TIMING_OPTIONS}
          value={draft.timing}
          onChange={(timing) => set({ timing })}
        />
        {draft.timing === 'any' ? (
          <>
            <ChoiceButtons
              label="How many times a day"
              options={ANY_COUNT_OPTIONS}
              value={String(draft.anyCount) as '1' | '2' | '3'}
              onChange={(count) => set({ anyCount: Number(count) })}
            />
            <ThemedText type="small" themeColor="textSecondary">
              Take it whenever suits you. A dose only counts as missed if the day ends without it.
            </ThemedText>
          </>
        ) : null}
      </FieldGroup>

      {draft.timing === 'set' ? (
        <FieldGroup>
          <ThemedText type="item">Times to take it</ThemedText>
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
              <Chip
                key={time}
                label={`+ ${timeLabel(time)}`}
                accessibilityLabel={`Add ${timeLabel(time)}`}
                onPress={() => addTime(time)}
              />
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
          <Button label="Add time" variant="secondary" onPress={() => addTime(timeText)} />
          <FormError message={timeError} />
        </FieldGroup>
      ) : null}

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

      <FieldGroup>
        <ChoiceButtons
          label="Which days"
          options={HOW_OPTIONS}
          value={draft.how}
          onChange={(how) => set({ how })}
        />
        {draft.how === 'weekdays' ? (
          <View style={styles.week} accessibilityLabel="Days of the week">
            {WEEK.map((day) => (
              <Chip
                key={day}
                label={WEEKDAY_SHORT[day]}
                selected={draft.weekdays.includes(day)}
                onPress={() => toggleWeekday(day)}
              />
            ))}
          </View>
        ) : null}
        {draft.how === 'weekly' ? (
          <View style={styles.week} accessibilityLabel="Day of the week">
            {WEEK.map((day) => (
              <Chip
                key={day}
                label={WEEKDAY_SHORT[day]}
                selected={draft.weeklyDay === day}
                onPress={() => set({ weeklyDay: day })}
              />
            ))}
          </View>
        ) : null}
        {draft.how === 'everyNDays' ? (
          <TextField
            label="Every how many days?"
            hint={`2 to ${MAX_INTERVAL}, counted from the start date. 2 is alternate days`}
            value={draft.intervalText}
            onChangeText={(intervalText) => set({ intervalText })}
            keyboardType="number-pad"
            maxLength={2}
          />
        ) : null}
        {schedule && schedule.type !== 'asNeeded' && (schedule.type !== 'weekdays' || schedule.weekdays.length > 0) ? (
          <RepeatPreview schedule={{ startDate: draft.startDate.trim(), durationDays, schedule }} />
        ) : null}
      </FieldGroup>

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
  },
  amount: {
    gap: Spacing.twoHalf,
  },
  week: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  quickTimes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});

/**
 * A soft box that keeps related choices together. Inside a card it is one step darker
 * than the card; on the page it is a soft tile. Fields and chips inside turn white.
 */
function FieldGroup({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const onTile = useSurface() === 'tile';
  return (
    <SurfaceContext value="tile">
      <View
        style={[
          styles.group,
          { backgroundColor: onTile ? theme.backgroundSelected : theme.backgroundElement },
        ]}>
        {children}
      </View>
    </SurfaceContext>
  );
}
