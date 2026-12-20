import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { formatTime, formatWeekdayDay, withFoodLabel } from '@/data/format';
import {
  MAX_INTERVAL,
  MAX_STEPS,
  MAX_TIMES,
  draftEndDate,
  draftSchedule,
  draftStrength,
  editDraft,
  newStepDraft,
  stepTotal,
  usesSteps,
  validateMedicineDraft,
  withHowOften,
  type AmountUnit,
  type CheckField,
  type CustomKind,
  type HowOften,
  type LengthKind,
  type MedicineDraft,
  type StepDraft,
} from '@/data/medicine-draft';
import { medicineSummary } from '@/data/medicine-summary';
import { WEEKDAY_SHORT, parseTimeInput } from '@/data/schedule';
import { MEDICINE_FORMS, type WithFood } from '@/data/types';
import { SurfaceContext, useControlFill, useSurface } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';

import { Button } from './button';
import { ChoiceButtons } from './choice-buttons';
import { ConfirmDialog } from './confirm-dialog';
import { Chip } from './chip';
import { FormError } from './form-error';
import { Icon, type IconName } from './icon';
import { FORM_LABEL, PillIcon } from './pill-icon';
import { CheckedAgainstPrescription, PleaseCheck } from './please-check';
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

const HOW_OPTIONS: { value: HowOften; title: string; detail: string; icon: IconName }[] = [
  { value: 'daily', title: 'Every day', detail: 'At the same times each day', icon: 'today' },
  {
    value: 'asNeeded',
    title: 'Only when needed',
    detail: 'No set times, e.g. for pain or fever',
    icon: 'pill',
  },
  {
    value: 'custom',
    title: 'Custom',
    detail: 'Every few days, or on some days of the week',
    icon: 'timer',
  },
];

const CUSTOM_OPTIONS: { value: CustomKind; label: string }[] = [
  { value: 'everyNDays', label: 'Every X days' },
  { value: 'weekdays', label: 'Specific days of the week' },
];

/** Monday first, as people read a week (0 is Sunday). */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** Quick picks so most people never need to type a time. */
const COMMON_TIMES = ['08:00', '14:00', '21:00'];

const timeLabel = (time: string) => formatTime(`0000-00-00T${time}`);

type StepFieldsProps = {
  draft: MedicineDraft;
  onChange: (draft: MedicineDraft) => void;
};

/**
 * Step 2, for one medicine: its name, how much, its form (tablet, capsule, liquid…),
 * food and notes. "What is it for" only when there is no prescription to say it.
 */
export function MedicineBasicsFields({
  draft,
  onChange,
  showProblem = false,
}: StepFieldsProps & { showProblem?: boolean }) {
  const set = (fields: Partial<MedicineDraft>) => onChange(editDraft(draft, fields));
  const flagged = (field: CheckField) => draft.check.includes(field);

  return (
    <>
      <PleaseCheck active={flagged('name')}>
        <TextField
          label="Medicine name"
          value={draft.name}
          onChangeText={(name) => set({ name })}
          placeholder="e.g. Paracetamol"
          autoCapitalize="words"
          maxLength={80}
        />
      </PleaseCheck>
      {usesSteps(draft) ? (
        <ThemedText type="small" themeColor="textSecondary">
          The dose changes over the days: its amounts are in the dose steps.
        </ThemedText>
      ) : (
        <PleaseCheck active={flagged('strength')}>
          <View style={styles.amount}>
            <TextField
              label="Strength or amount"
              hint={
                draft.unit === 'other'
                  ? 'Optional. Type it in words, e.g. 1 tablet or half a spoon'
                  : 'Optional. mg for tablets, ml for syrups'
              }
              value={draft.amount}
              onChangeText={(amount) => set({ amount })}
              placeholder={
                draft.unit === 'other' ? 'e.g. 1 tablet' : draft.unit === 'mg' ? 'e.g. 650' : 'e.g. 5'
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
        </PleaseCheck>
      )}
      <PleaseCheck active={flagged('form')}>
        <FormPicker value={draft.form} onChange={(form) => set({ form })} />
      </PleaseCheck>
      <PleaseCheck active={flagged('food')}>
        <ChoiceButtons
          label="Food"
          options={FOOD_OPTIONS}
          value={draft.withFood}
          onChange={(withFood) => set({ withFood })}
        />
      </PleaseCheck>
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
      <PleaseCheck active={flagged('notes')}>
        <TextField
          label="Notes"
          hint="Optional"
          value={draft.notes}
          onChangeText={(notes) => set({ notes })}
          placeholder="e.g. Stop if the rash comes back"
          multiline
          maxLength={1000}
        />
      </PleaseCheck>
    </>
  );
}

/** Tablet, capsule, softgel, liquid…: a tile with its picture for each. */
function FormPicker({
  value,
  onChange,
}: {
  value: MedicineDraft['form'];
  onChange: (form: MedicineDraft['form']) => void;
}) {
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];

  return (
    <View style={styles.field}>
      <ThemedText type="defaultBold">Form</ThemedText>
      <View style={styles.forms} accessibilityRole="radiogroup" accessibilityLabel="Form">
        {MEDICINE_FORMS.map((form) => {
          const selected = form === value;
          return (
            <Pressable
              key={form}
              accessibilityRole="radio"
              accessibilityLabel={FORM_LABEL[form]}
              accessibilityState={{ selected }}
              onPress={() => onChange(form)}
              style={({ pressed }) => [
                styles.formTile,
                {
                  backgroundColor: selected ? theme.tintSoft : fill,
                  borderColor: selected ? theme.primary : 'transparent',
                },
                pressed && styles.dim,
              ]}>
              <PillIcon
                form={form}
                size={30}
                color={theme.primary}
                light={theme.surface}
                outline={theme.text}
              />
              <ThemedText
                type={selected ? 'smallBold' : 'small'}
                themeColor={selected ? 'onTintSoft' : 'text'}
                numberOfLines={1}
                adjustsFontSizeToFit>
                {FORM_LABEL[form]}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Step 3, for one medicine: Every day, Only when needed or Custom (every X days, or days
 * of the week); the times of day (none when needed); and whether the dose changes over
 * the days (steps, not when needed).
 */
export function HowOftenFields({ draft, onChange }: StepFieldsProps) {
  const set = (fields: Partial<MedicineDraft>) => onChange(editDraft(draft, fields));
  const asNeeded = draft.how === 'asNeeded';

  const toggleWeekday = (day: number) =>
    set({
      weekdays: draft.weekdays.includes(day)
        ? draft.weekdays.filter((d) => d !== day)
        : [...draft.weekdays, day].sort(),
    });

  return (
    <>
      <PleaseCheck active={draft.check.includes('howOften')}>
        <View style={styles.field} accessibilityRole="radiogroup" accessibilityLabel="How often">
          {HOW_OPTIONS.map((option) => (
            <BigChoice
              key={option.value}
              icon={option.icon}
              title={option.title}
              detail={option.detail}
              selected={draft.how === option.value}
              onPress={() => onChange(withHowOften(draft, option.value))}
            />
          ))}
        </View>

        {draft.how === 'custom' ? (
          <FieldGroup>
            <ChoiceButtons
              label="Which days?"
              options={CUSTOM_OPTIONS}
              value={draft.custom}
              onChange={(custom) => set({ custom })}
            />
            {draft.custom === 'everyNDays' ? (
              <NumberStepper
                label="Every how many days?"
                value={draft.interval}
                min={2}
                max={MAX_INTERVAL}
                describe={(n) => (n === 2 ? 'Every 2 days (alternate days)' : `Every ${n} days`)}
                onChange={(interval) => set({ interval })}
              />
            ) : null}
            {draft.custom === 'weekdays' ? (
              <>
                <ThemedText type="defaultBold">On which days?</ThemedText>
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
                <ThemedText type="small" themeColor="textSecondary">
                  One or more. For a weekly medicine, choose just its day.
                </ThemedText>
              </>
            ) : null}
          </FieldGroup>
        ) : null}
      </PleaseCheck>

      {asNeeded ? (
        <ThemedText type="small" themeColor="textSecondary">
          No set times. Tap “Took one now” on Today each time you take it. It never counts as
          missed.
        </ThemedText>
      ) : (
        <>
          <PleaseCheck active={draft.check.includes('times')}>
            <TimesFields draft={draft} onChange={onChange} />
          </PleaseCheck>
          <DoseStepsFields draft={draft} onChange={onChange} />
        </>
      )}
    </>
  );
}

/** A big tappable choice with an icon, a title and a line under it. */
function BigChoice({
  icon,
  title,
  detail,
  selected,
  onPress,
}: {
  icon: IconName;
  title: string;
  detail: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${title}. ${detail}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.bigChoice,
        {
          backgroundColor: selected ? theme.tintSoft : fill,
          borderColor: selected ? theme.primary : 'transparent',
        },
        pressed && styles.dim,
      ]}>
      <View
        style={[styles.bigIcon, { backgroundColor: selected ? theme.primary : theme.surface }]}>
        <Icon name={icon} size={22} color={selected ? theme.onPrimary : theme.text} />
      </View>
      <View style={styles.flex}>
        <ThemedText type="item" themeColor={selected ? 'onTintSoft' : 'text'}>
          {title}
        </ThemedText>
        <ThemedText type="small" themeColor={selected ? 'onTintSoft' : 'textSecondary'}>
          {detail}
        </ThemedText>
      </View>
      <View
        style={[
          styles.radio,
          { borderColor: selected ? theme.primary : theme.borderStrong },
          selected && { backgroundColor: theme.primary },
        ]}>
        {selected ? <Icon name="check" size={16} color={theme.onPrimary} /> : null}
      </View>
    </Pressable>
  );
}

/** − 2 + : a whole number from `min` to `max`, with what it means under it. */
function NumberStepper({
  label,
  value,
  min,
  max,
  describe,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  describe: (n: number) => string;
  onChange: (n: number) => void;
}) {
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];
  const step = (by: number) => onChange(Math.min(max, Math.max(min, value + by)));

  return (
    <View style={styles.field}>
      <ThemedText type="defaultBold">{label}</ThemedText>
      <View
        style={styles.stepper}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value, text: describe(value) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}>
        <StepperButton label="−" disabled={value <= min} fill={fill} onPress={() => step(-1)} />
        <ThemedText type="title" style={styles.stepperValue}>
          {value}
        </ThemedText>
        <StepperButton label="+" disabled={value >= max} fill={fill} onPress={() => step(1)} />
      </View>
      <ThemedText themeColor="textSecondary">{describe(value)}</ThemedText>
    </View>
  );
}

function StepperButton({
  label,
  disabled,
  fill,
  onPress,
}: {
  label: string;
  disabled: boolean;
  fill: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      importantForAccessibility="no"
      accessibilityElementsHidden
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.stepperButton,
        { backgroundColor: fill },
        (pressed || disabled) && styles.dim,
      ]}>
      <ThemedText type="title">{label}</ThemedText>
    </Pressable>
  );
}

/** At set times (quick picks and typed times) or any time of day, so many times a day. */
function TimesFields({ draft, onChange }: StepFieldsProps) {
  const [timeText, setTimeText] = useState('');
  const [timeError, setTimeError] = useState<string | null>(null);
  const set = (fields: Partial<MedicineDraft>) => onChange(editDraft(draft, fields));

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
    <FieldGroup>
      <ChoiceButtons
        label="Times of day"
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
      ) : (
        <>
          {draft.times.length === 0 ? (
            <ThemedText themeColor="textSecondary">No times added yet.</ThemedText>
          ) : (
            draft.times.map((time) => (
              <RemovableChip
                key={time}
                label={timeLabel(time)}
                confirmQuestion={`Remove ${timeLabel(time)}?`}
                confirmDetail={`${draft.name.trim() || 'This medicine'} will no longer be due at ${timeLabel(time)}.`}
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
  );
}

/** "Does the dose change over the days?" and its steps. */
function DoseStepsFields({ draft, onChange }: StepFieldsProps) {
  const theme = useTheme();
  const set = (fields: Partial<MedicineDraft>) => onChange({ ...draft, ...fields });

  const setStepsOn = (stepsOn: boolean) => {
    // The first time it is turned on, step 1 starts from the amount and days typed so far.
    const untouched = draft.steps.every((s) => !s.amount.trim() && !s.daysText.trim());
    if (stepsOn && untouched) {
      const [first, ...rest] = draft.steps;
      const days = draft.length === 'count' && draft.countUnit === 'days' ? draft.countText : '';
      set({ stepsOn, steps: [{ ...first, amount: draftStrength(draft), daysText: days }, ...rest] });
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

  return (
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
  );
}

const DAILY_LENGTH: { value: LengthKind; label: string }[] = [
  { value: 'count', label: 'Number of days' },
  { value: 'ongoing', label: 'Ongoing' },
];
const CUSTOM_LENGTH: { value: LengthKind; label: string }[] = [
  { value: 'count', label: 'Days or weeks' },
  { value: 'ongoing', label: 'Ongoing' },
];
const AS_NEEDED_LENGTH: { value: LengthKind; label: string }[] = [
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'until', label: 'Until a date' },
];
const UNIT_CHOICES: { value: 'days' | 'weeks'; label: string }[] = [
  { value: 'days', label: 'Days' },
  { value: 'weeks', label: 'Weeks' },
];

/**
 * Step 4, for one medicine: how long (days for every day; days or weeks for a custom
 * schedule; an optional "until" date when needed; or ongoing), from which start date, and
 * the end date that comes out of it. With dose steps the steps set the length.
 */
export function HowLongFields({ draft, onChange }: StepFieldsProps) {
  const theme = useTheme();
  const set = (fields: Partial<MedicineDraft>) => onChange(editDraft(draft, fields));
  const end = draftEndDate(draft);
  const steps = usesSteps(draft);
  const total = stepTotal(draft);
  const ongoing = !steps && draft.length === 'ongoing';

  return (
    <FieldGroup>
        {steps ? (
          <View style={styles.locked} accessible>
            <View style={styles.lockedTitle}>
              <ThemedText type="defaultBold" style={styles.flex}>
                How long
              </ThemedText>
              <Chip label="Set by dose steps" symbol="●" tone="brand" />
            </View>
            <ThemedText type="item">
              {total > 0 ? `${total} ${total === 1 ? 'day' : 'days'} in all` : 'Not set yet'}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              The dose steps add up to this. Go back to How often to change them.
            </ThemedText>
          </View>
        ) : draft.how === 'asNeeded' ? (
          <PleaseCheck active={draft.check.includes('durationDays')}>
            <ChoiceButtons
              label="How long"
              options={AS_NEEDED_LENGTH}
              value={draft.length}
              onChange={(length) => set({ length })}
            />
            {draft.length === 'until' ? (
              <TextField
                label="Until"
                hint="Year-month-day, the last day you may take it"
                value={draft.untilDate}
                onChangeText={(untilDate) => set({ untilDate })}
                placeholder="2027-01-31"
                keyboardType="numbers-and-punctuation"
                maxLength={10}
              />
            ) : null}
          </PleaseCheck>
        ) : (
          <PleaseCheck active={draft.check.includes('durationDays')}>
            <ChoiceButtons
              label="How long"
              options={draft.how === 'daily' ? DAILY_LENGTH : CUSTOM_LENGTH}
              value={draft.length}
              onChange={(length) => set({ length })}
            />
            {draft.length === 'count' ? (
              <View style={styles.countRow}>
                <View style={styles.countField}>
                  <TextField
                    label={
                      draft.how === 'daily' || draft.countUnit === 'days'
                        ? 'Number of days'
                        : 'Number of weeks'
                    }
                    value={draft.countText}
                    onChangeText={(countText) => set({ countText })}
                    keyboardType="number-pad"
                    maxLength={4}
                  />
                </View>
                {draft.how === 'custom' ? (
                  <View style={styles.countUnit}>
                    <ChoiceButtons
                      label="In"
                      options={UNIT_CHOICES}
                      value={draft.countUnit}
                      onChange={(countUnit) => set({ countUnit })}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
          </PleaseCheck>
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
        <View style={styles.endLine} accessibilityLiveRegion="polite">
          <Icon name="today" size={20} color={theme.text} />
          <ThemedText type="defaultBold">
            {ongoing ? 'Ongoing, no end date' : end ? `Ends ${formatWeekdayDay(end)}` : 'Ends —'}
          </ThemedText>
        </View>
    </FieldGroup>
  );
}

/**
 * The medicine as one plain sentence and, unless it is only taken when needed, the next
 * two weeks as a calendar, to check before saving. With `confirm` (a medicine read from a
 * photo), a tick box to say it was checked against the prescription.
 */
export function MedicineCheck({
  draft,
  title,
  confirm,
}: {
  draft: MedicineDraft;
  title?: string;
  confirm?: { checked: boolean; onChange: (checked: boolean) => void };
}) {
  const input = validateMedicineDraft(draft);
  const schedule = draftSchedule(draft);
  const ready = typeof input !== 'string';
  return (
    <FieldGroup>
      <ThemedText type="defaultBold">{title ?? 'Check before saving'}</ThemedText>
      {ready ? (
        <ThemedText accessibilityLiveRegion="polite">{medicineSummary(input)}</ThemedText>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          {input}
        </ThemedText>
      )}
      {ready && schedule && schedule.type !== 'asNeeded' ? (
        <RepeatPreview
          schedule={{ startDate: input.startDate, durationDays: input.durationDays, schedule }}
        />
      ) : null}
      {confirm ? <CheckedAgainstPrescription {...confirm} /> : null}
    </FieldGroup>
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
  const [confirming, setConfirming] = useState(false);
  const n = index + 1;
  const amount = step.amount.trim();
  const days = step.daysText.trim();
  return (
    <View style={[styles.step, { borderColor: fill }]}>
      {confirming ? (
        <ConfirmDialog
          question={`Remove step ${n}?`}
          detail={
            amount && days
              ? `${amount} for ${days} ${days === '1' ? 'day' : 'days'} will be taken out of the steps.`
              : 'It will be taken out of the steps.'
          }
          confirmLabel="Remove"
          tone="danger"
          onConfirm={() => {
            setConfirming(false);
            onRemove();
          }}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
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
        <IconButton
          icon="close"
          label={`Remove step ${n}`}
          danger
          onPress={() => setConfirming(true)}
        />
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
 * A soft box that keeps related choices together. Inside a card it is one step darker
 * than the card; on the page it is a soft tile. Fields and chips inside turn white.
 */
export function FieldGroup({ children }: { children: ReactNode }) {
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

const styles = StyleSheet.create({
  group: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.large,
  },
  field: {
    gap: Spacing.two,
  },
  amount: {
    gap: Spacing.twoHalf,
  },
  forms: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  formTile: {
    width: 76,
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    padding: Spacing.one,
    borderRadius: Radius.medium,
    borderWidth: 2,
  },
  bigChoice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 76,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.large,
    borderWidth: 2,
  },
  bigIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radio: {
    width: 26,
    height: 26,
    borderRadius: Radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  stepperButton: {
    width: MinTapTarget + 8,
    height: MinTapTarget + 8,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    minWidth: 48,
    textAlign: 'center',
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
  locked: {
    gap: Spacing.one,
  },
  lockedTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  countRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: Spacing.three,
  },
  countField: {
    flexGrow: 1,
    flexBasis: 120,
  },
  countUnit: {
    flexGrow: 1,
  },
  endLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.one,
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
