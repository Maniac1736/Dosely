import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { formatTime, withFoodLabel } from '@/data/format';
import {
  MAX_INTERVAL,
  MAX_STEPS,
  MAX_TIMES,
  draftSchedule,
  draftStrength,
  newStepDraft,
  stepTotal,
  validateMedicineDraft,
  type AmountUnit,
  type MedicineDraft,
  type StepDraft,
} from '@/data/medicine-draft';
import { medicineSummary } from '@/data/medicine-summary';
import { WEEKDAY_SHORT, parseTimeInput } from '@/data/schedule';
import type { ScheduleType, WithFood } from '@/data/types';
import { SurfaceContext, useControlFill, useSurface } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { ChoiceButtons } from './choice-buttons';
import { Chip } from './chip';
import { FormError } from './form-error';
import { Icon, type IconName } from './icon';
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

/**
 * The medicine form, used to add and to edit, in the order a prescription is read: name
 * and amount; how many days and from when; how often; whether the dose changes over the
 * days (steps, which then set the number of days); at what times (none for "only when
 * needed"); food, what it is for and notes; and last, the medicine in one sentence with a
 * 2-week calendar, to check before saving.
 */
export function MedicineFields({ draft, onChange, showProblem = true }: MedicineFieldsProps) {
  const theme = useTheme();
  const [timeText, setTimeText] = useState('');
  const [timeError, setTimeError] = useState<string | null>(null);
  const set = (fields: Partial<MedicineDraft>) => onChange({ ...draft, ...fields });
  const asNeeded = draft.how === 'asNeeded';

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

  const setStepsOn = (stepsOn: boolean) => {
    // The first time it is turned on, step 1 starts from the amount and days typed above.
    const untouched = draft.steps.every((s) => !s.amount.trim() && !s.daysText.trim());
    if (stepsOn && untouched) {
      const [first, ...rest] = draft.steps;
      set({
        stepsOn,
        steps: [
          {
            ...first,
            amount: draftStrength(draft),
            daysText: draft.length === 'days' ? draft.daysText : '',
          },
          ...rest,
        ],
      });
      return;
    }
    set({ stepsOn });
  };
  const changeStep = (key: string, fields: Partial<StepDraft>) =>
    set({ steps: draft.steps.map((s) => (s.key === key ? { ...s, ...fields } : s)) });
  const moveStep = (index: number, by: -1 | 1) => {
    const steps = [...draft.steps];
    [steps[index], steps[index + by]] = [steps[index + by], steps[index]];
    set({ steps });
  };

  const total = stepTotal(draft);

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
      {draft.stepsOn ? null : (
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
      )}

      {/* 1. How many days, and from when. */}
      <FieldGroup>
        {draft.stepsOn ? (
          <View style={styles.locked} accessible>
            <ThemedText type="defaultBold">How many days</ThemedText>
            <ThemedText>
              {total > 0 ? `${total} ${total === 1 ? 'day' : 'days'} in all` : 'Not set yet'}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Set by the dose steps below. Change the steps to change it.
            </ThemedText>
          </View>
        ) : (
          <>
            <ChoiceButtons
              label="How many days"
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
          </>
        )}
        <TextField
          label="Start date"
          hint="Year-month-day"
          value={draft.startDate}
          onChangeText={(startDate) => set({ startDate })}
          placeholder="2026-12-18"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
      </FieldGroup>

      {/* 2. How often. */}
      <FieldGroup>
        <ChoiceButtons
          label="How often"
          options={HOW_OPTIONS}
          value={draft.how}
          onChange={(how) => set({ how })}
        />
        {draft.how === 'everyNDays' ? (
          <TextField
            label="Every how many days?"
            hint={`2 to ${MAX_INTERVAL}, counted from the start date. 2 means alternate days`}
            value={draft.intervalText}
            onChangeText={(intervalText) => set({ intervalText })}
            keyboardType="number-pad"
            maxLength={2}
          />
        ) : null}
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
          <View style={styles.week} accessibilityRole="radiogroup" accessibilityLabel="Day of the week">
            {WEEK.map((day) => (
              <Chip
                key={day}
                label={WEEKDAY_SHORT[day]}
                selected={draft.weeklyDay === day}
                accessibilityRole="radio"
                onPress={() => set({ weeklyDay: day })}
              />
            ))}
          </View>
        ) : null}
        {asNeeded ? (
          <ThemedText type="small" themeColor="textSecondary">
            No set times. Tap “Took one now” on Today each time you take it. It never counts as
            missed.
          </ThemedText>
        ) : null}
      </FieldGroup>

      {/* 3. Does the dose change over the days? */}
      <FieldGroup>
        <View style={styles.switchRow}>
          <View style={styles.flex}>
            <ThemedText type="defaultBold">Does the dose change over the days?</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              For example 2 tablets for 3 days, then 1 tablet for 5 days
            </ThemedText>
          </View>
          <Switch
            value={draft.stepsOn}
            onValueChange={setStepsOn}
            accessibilityLabel="Does the dose change over the days?"
            trackColor={{ false: theme.borderStrong, true: theme.primary }}
            thumbColor={theme.surface}
            ios_backgroundColor={theme.borderStrong}
          />
        </View>
        {draft.stepsOn ? (
          <>
            {draft.steps.map((step, index) => (
              <StepRow
                key={step.key}
                step={step}
                index={index}
                count={draft.steps.length}
                onChange={(fields) => changeStep(step.key, fields)}
                onMove={(by) => moveStep(index, by)}
                onRemove={() => set({ steps: draft.steps.filter((s) => s.key !== step.key) })}
              />
            ))}
            {draft.steps.length < MAX_STEPS ? (
              <Button
                label="Add step"
                icon="add"
                variant="secondary"
                onPress={() => set({ steps: [...draft.steps, newStepDraft()] })}
              />
            ) : null}
            <View style={[styles.safety, { backgroundColor: theme.warningSoft }]} accessible>
              <Icon name="warning" size={20} color={theme.warning} />
              <ThemedText type="small" themeColor="warningText" style={styles.flex}>
                Enter the doses exactly as your doctor prescribed. Don’t change or stop a tapering
                dose without asking your doctor.
              </ThemedText>
            </View>
          </>
        ) : null}
      </FieldGroup>

      {/* 4. At what times. None for "only when needed". */}
      {asNeeded ? null : (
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
                Take it whenever suits you. A dose only counts as missed if the day ends without
                it.
              </ThemedText>
            </>
          ) : (
            <>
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
            </>
          )}
        </FieldGroup>
      )}

      <ChoiceButtons
        label="Food"
        options={FOOD_OPTIONS}
        value={draft.withFood}
        onChange={(withFood) => set({ withFood })}
      />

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

      <CheckBeforeSaving draft={draft} />
    </>
  );
}

/**
 * One step of a changing dose: the amount and for how many days, with ↑ ↓ to reorder
 * and × to remove.
 */
function StepRow({
  step,
  index,
  count,
  onChange,
  onMove,
  onRemove,
}: {
  step: StepDraft;
  index: number;
  count: number;
  onChange: (fields: Partial<StepDraft>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];
  const n = index + 1;
  return (
    <View style={[styles.step, { borderColor: fill }]}>
      <View style={styles.stepHeader}>
        <ThemedText type="defaultBold" style={styles.flex}>
          {index === 0 ? 'Step 1' : `Then, step ${n}`}
        </ThemedText>
        <IconButton
          icon="up"
          label={`Move step ${n} up`}
          disabled={index === 0}
          onPress={() => onMove(-1)}
        />
        <IconButton
          icon="down"
          label={`Move step ${n} down`}
          disabled={index === count - 1}
          onPress={() => onMove(1)}
        />
        <IconButton icon="close" label={`Remove step ${n}`} danger onPress={onRemove} />
      </View>
      <View style={styles.stepFields}>
        <View style={styles.stepAmount}>
          <TextField
            label="Dose"
            value={step.amount}
            onChangeText={(amount) => onChange({ amount })}
            placeholder="e.g. 2 tablets"
            accessibilityLabel={`Dose for step ${n}`}
            maxLength={40}
          />
        </View>
        <View style={styles.stepDays}>
          <TextField
            label="Days"
            value={step.daysText}
            onChangeText={(daysText) => onChange({ daysText })}
            placeholder="e.g. 3"
            accessibilityLabel={`Number of days for step ${n}`}
            keyboardType="number-pad"
            maxLength={3}
          />
        </View>
      </View>
    </View>
  );
}

function IconButton({
  icon,
  label,
  onPress,
  disabled = false,
  danger = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.iconButton, (pressed || disabled) && styles.dim]}>
      <Icon
        name={icon}
        size={22}
        color={disabled ? theme.textFaint : danger ? theme.dangerText : theme.text}
      />
    </Pressable>
  );
}

/**
 * The medicine as one plain sentence and, unless it is only taken when needed, the next
 * two weeks as a calendar, so people can check it before saving.
 */
function CheckBeforeSaving({ draft }: { draft: MedicineDraft }) {
  const input = validateMedicineDraft(draft);
  const schedule = draftSchedule(draft);
  const ready = typeof input !== 'string';
  return (
    <FieldGroup>
      <ThemedText type="defaultBold">Check before saving</ThemedText>
      {ready ? (
        <ThemedText accessibilityLiveRegion="polite">{medicineSummary(input)}</ThemedText>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Fill in the details above to see the medicine in one sentence.
        </ThemedText>
      )}
      {ready && schedule && schedule.type !== 'asNeeded' ? (
        <RepeatPreview
          schedule={{ startDate: input.startDate, durationDays: input.durationDays, schedule }}
        />
      ) : null}
    </FieldGroup>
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
  locked: {
    gap: Spacing.half,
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  step: {
    gap: Spacing.one,
    paddingTop: Spacing.two,
    borderTopWidth: 2,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepFields: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  stepAmount: {
    flexGrow: 2,
    flexBasis: 160,
  },
  stepDays: {
    flexGrow: 1,
    flexBasis: 88,
  },
  iconButton: {
    width: MinTapTarget,
    height: MinTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  dim: {
    opacity: 0.5,
  },
  safety: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    padding: Spacing.twoHalf,
    borderRadius: Radius.medium,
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
