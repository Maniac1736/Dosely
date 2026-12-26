import { useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type TextInputInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { MinTapTarget, Radius, Spacing } from '@/constants/theme';
import { formatHourMinute, formatWeekdayDay, toLocalIsoDate, weekdayName } from '@/data/format';
import {
  MAX_INTERVAL,
  MAX_STEPS,
  MAX_TIMES,
  draftEndDate,
  draftSchedule,
  draftStrength,
  editDraft,
  fillReminderTimes,
  missingReminders,
  newStepDraft,
  stepTotal,
  usesSteps,
  validateMedicineDraft,
  withHowOften,
  type AmountUnit,
  type CustomKind,
  type HowOften,
  type LengthKind,
  type MedicineDraft,
  type StepDraft,
} from '@/data/medicine-draft';
import { medicineSummary } from '@/data/medicine-summary';
import type { WithFood } from '@/data/types';
import { SurfaceContext, useControlFill, useSurface } from '@/hooks/use-surface';
import { useTheme } from '@/hooks/use-theme';
import type { TFunction } from '@/i18n';

import { Button } from './button';
import { ChoiceButtons } from './choice-buttons';
import { ConfirmDialog } from './confirm-dialog';
import { Chip } from './chip';
import { DateField } from './date-field';
import { FormError } from './form-error';
import { Icon, type IconName } from './icon';
import { MedicineIcon } from './medicine-icon';
import { CheckedAgainstPrescription, PleaseCheck } from './please-check';
import { OptionCard, OptionCardGroup } from './option-card';
import { RepeatPreview } from './repeat-preview';
import { StepButton, Stepper } from './stepper';
import { TextField } from './text-field';
import { nextQuarterHour, useTimePicker } from './time-picker';
import { ThemedText } from './themed-text';
import { TimeChips } from './time-chips';
import { ToggleRow } from './toggle-row';

const foodOptions = (t: TFunction): { value: WithFood; label: string }[] =>
  (['before', 'after', 'with', 'any'] as const).map((value) => ({
    value,
    // The picker keeps the short "Any time"; elsewhere it reads "With or without food".
    label: t(`withFood.${value}`),
  }));

const unitOptions = (t: TFunction): { value: AmountUnit; label: string }[] => [
  { value: 'mg', label: 'mg' },
  { value: 'ml', label: 'ml' },
  { value: 'drops', label: t('medicineSteps.unitDrops') },
  { value: 'other', label: t('medicineSteps.unitOther') },
];

const timingOptions = (t: TFunction): { value: MedicineDraft['timing']; label: string }[] => [
  { value: 'set', label: t('medicineSteps.atSetTimes') },
  { value: 'any', label: t('schedule.anyTimeOfDay') },
];

const HOW_OPTIONS: { value: HowOften; icon: IconName }[] = [
  { value: 'daily', icon: 'today' },
  { value: 'asNeeded', icon: 'pill' },
  { value: 'custom', icon: 'timer' },
];

const customOptions = (t: TFunction): { value: CustomKind; label: string }[] => [
  { value: 'everyNDays', label: t('medicineSteps.everyXDays') },
  { value: 'weekdays', label: t('medicineSteps.specificDays') },
];

/** Monday first, as people read a week (0 is Sunday). */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** Quick picks, so most times are one tap. Any other time comes from the phone's picker. */
const COMMON_TIMES = ['08:00', '14:00', '21:00'];

const timeLabel = (t: TFunction, time: string) => formatHourMinute(t, time);

type StepFieldsProps = {
  draft: MedicineDraft;
  onChange: (draft: MedicineDraft) => void;
};

/**
 * Step 2, for one medicine: its name, how much,
 * food and notes. "What is it for" only when there is no prescription to say it.
 */
export function MedicineBasicsFields({
  draft,
  onChange,
  showProblem = false,
}: StepFieldsProps & { showProblem?: boolean }) {
  const { t } = useTranslation();
  const set = (fields: Partial<MedicineDraft>) => onChange(editDraft(draft, fields));
  // Next on the name goes to the amount (when the dose doesn't change over the days).
  const amountRef = useRef<TextInputInstance>(null);
  const notesRef = useRef<TextInputInstance>(null);

  return (
    <>
      <PleaseCheck active={draft.check.includes('name')}>
        <TextField
          label={t('medicineSteps.name')}
          value={draft.name}
          onChangeText={(name) => set({ name })}
          placeholder={t('medicineSteps.namePlaceholder')}
          autoCapitalize="words"
          maxLength={80}
          {...(usesSteps(draft) ? { returnKeyType: 'done' as const } : { next: amountRef })}
        />
      </PleaseCheck>
      {usesSteps(draft) ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('medicineSteps.amountInSteps')}
        </ThemedText>
      ) : (
        <View style={styles.amount}>
          <TextField
            ref={amountRef}
            returnKeyType="done"
            label={t('medicineSteps.strength')}
            hint={
              draft.unit === 'other'
                ? t('medicineSteps.strengthHintOther')
                : t('medicineSteps.strengthHint')
            }
            value={draft.amount}
            onChangeText={(amount) => set({ amount })}
            placeholder={
              draft.unit === 'other'
                ? t('medicineSteps.strengthPlaceholderOther')
                : t('medicineSteps.example', { value: draft.unit === 'mg' ? '650' : '5' })
            }
            keyboardType={draft.unit === 'other' ? 'default' : 'decimal-pad'}
            maxLength={draft.unit === 'other' ? 40 : 8}
          />
          <ChoiceButtons
            label={t('medicineSteps.unit')}
            options={unitOptions(t)}
            value={draft.unit}
            onChange={(unit) => set({ unit })}
          />
        </View>
      )}
      <ChoiceButtons
        label={t('medicineSteps.food')}
        options={foodOptions(t)}
        value={draft.withFood}
        onChange={(withFood) => set({ withFood })}
      />
      {showProblem ? (
        <TextField
          label={t('medicineSteps.problem')}
          hint={t('medicineSteps.problemHint')}
          value={draft.problem}
          onChangeText={(problem) => set({ problem })}
          placeholder={t('medicineSteps.problemPlaceholder')}
          autoCapitalize="sentences"
          maxLength={80}
          next={notesRef}
        />
      ) : null}
      <TextField
        ref={notesRef}
        label={t('medicineSteps.notes')}
        hint={t('common.optional')}
        value={draft.notes}
        onChangeText={(notes) => set({ notes })}
        placeholder={t('medicineSteps.notesPlaceholder')}
        multiline
        maxLength={1000}
      />
    </>
  );
}

/**
 * Step 3, for one medicine: Every day, Only when needed or Custom (every X days, or days
 * of the week); the times of day (none when needed); and whether the dose changes over
 * the days (steps, not when needed).
 */
export function HowOftenFields({ draft, onChange }: StepFieldsProps) {
  const { t } = useTranslation();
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
        <OptionCardGroup label={t('medicineSteps.howOften')}>
          {HOW_OPTIONS.map((option) => (
            <OptionCard
              key={option.value}
              icon={option.icon}
              title={t(`medicineSteps.how.${option.value}.title`)}
              detail={t(`medicineSteps.how.${option.value}.detail`)}
              selected={draft.how === option.value}
              onPress={() => onChange(withHowOften(draft, option.value))}
            />
          ))}
        </OptionCardGroup>

        {draft.how === 'custom' ? (
          <FieldGroup>
            <ChoiceButtons
              label={t('medicineSteps.whichDays')}
              options={customOptions(t)}
              value={draft.custom}
              onChange={(custom) => set({ custom })}
            />
            {draft.custom === 'everyNDays' ? (
              <NumberStepper
                label={t('medicineSteps.everyHowMany')}
                value={draft.interval}
                min={2}
                max={MAX_INTERVAL}
                describe={(n) =>
                  n === 2 ? t('medicineSteps.everyTwoDays') : t('schedule.everyNDays', { count: n })
                }
                onChange={(interval) => set({ interval })}
              />
            ) : null}
            {draft.custom === 'weekdays' ? (
              <>
                <ThemedText type="defaultBold">{t('medicineSteps.onWhichDays')}</ThemedText>
                <View style={styles.week} accessibilityLabel={t('medicineSteps.daysOfWeek')}>
                  {WEEK.map((day) => (
                    <Chip
                      key={day}
                      label={weekdayName(t, day, 'short')}
                      selected={draft.weekdays.includes(day)}
                      onPress={() => toggleWeekday(day)}
                    />
                  ))}
                </View>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('medicineSteps.weekdaysHint')}
                </ThemedText>
              </>
            ) : null}
          </FieldGroup>
        ) : null}
      </PleaseCheck>

      {asNeeded ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('medicineSteps.asNeededHint')}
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
        <StepButton label="−" disabled={value <= min} fill={fill} onPress={() => step(-1)} />
        <ThemedText type="title" style={styles.stepperValue}>
          {value}
        </ThemedText>
        <StepButton label="+" disabled={value >= max} fill={fill} onPress={() => step(1)} />
      </View>
      <ThemedText themeColor="textSecondary">{describe(value)}</ThemedText>
    </View>
  );
}

/** At set times (quick picks and the phone's time picker) or any time of day, so many a day. */
function TimesFields({ draft, onChange }: StepFieldsProps) {
  const { t } = useTranslation();
  const [timeError, setTimeError] = useState<string | null>(null);
  const set = (fields: Partial<MedicineDraft>) => onChange(editDraft(draft, fields));

  const addTime = (time: string) => {
    if (draft.times.includes(time)) {
      setTimeError(t('medicineSteps.timeAlreadyAdded', { time: timeLabel(t, time) }));
      return;
    }
    if (draft.times.length >= MAX_TIMES) {
      setTimeError(t('medicineSteps.maxTimes', { count: MAX_TIMES }));
      return;
    }
    set({ times: [...draft.times, time].sort() });
    setTimeError(null);
  };
  const picker = useTimePicker({ title: t('medicineSteps.addATime'), onPick: addTime });

  return (
    <FieldGroup>
      <ChoiceButtons
        label={t('medicineSteps.timesOfDay')}
        options={timingOptions(t)}
        value={draft.timing}
        onChange={(timing) => set({ timing })}
      />
      {draft.timing === 'any' ? (
        <>
          <Stepper
            label={t('medicineSteps.howManyTimes')}
            valueText={String(draft.anyCount)}
            describe={t('medicineSteps.timesADay', { count: draft.anyCount })}
            canDecrease={draft.anyCount > 1}
            canIncrease={draft.anyCount < MAX_TIMES}
            onStep={(by) => {
              const anyCount = Math.min(MAX_TIMES, Math.max(1, draft.anyCount + by));
              // With reminders on, there stays at least one reminder time for each dose.
              const remindTimes = draft.remind
                ? fillReminderTimes(draft.remindTimes, anyCount)
                : draft.remindTimes;
              set({ anyCount, remindTimes });
            }}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {t('medicineSteps.anyTimeHint')}
          </ThemedText>
          <AnyTimeReminderFields draft={draft} onChange={onChange} />
        </>
      ) : (
        <>
          {draft.times.length === 0 ? (
            <ThemedText themeColor="textSecondary">{t('medicineSteps.noTimes')}</ThemedText>
          ) : null}
          <TimeChips
            times={draft.times}
            suggestions={COMMON_TIMES.filter((common) => !draft.times.includes(common))}
            label={(time) => timeLabel(t, time)}
            onAdd={addTime}
            onRemove={(time) => set({ times: draft.times.filter((other) => other !== time) })}
            otherDisabled={draft.times.length >= MAX_TIMES}
            onOther={() => {
              setTimeError(null);
              picker.open(nextQuarterHour());
            }}
            removal={(time) => ({
              question: t('medicineSteps.removeTime', { time: timeLabel(t, time) }),
              detail: t('medicineSteps.removeTimeDetail', {
                medicine: draft.name.trim() || t('medicineSteps.thisMedicine'),
                time: timeLabel(t, time),
              }),
            })}
          />
          {picker.sheet}
          <FormError message={timeError} />
        </>
      )}
    </FieldGroup>
  );
}

/**
 * For "Any time of day": no reminders (the dose still shows on Today), or reminders at set
 * times each day it is due, at least one for each time a day it is taken. Turning them on
 * starts from times spread over the day; any can be removed, and more added from quick
 * picks or the phone's clock, up to MAX_TIMES.
 */
function AnyTimeReminderFields({ draft, onChange }: StepFieldsProps) {
  const { t } = useTranslation();
  const [timeError, setTimeError] = useState<string | null>(null);
  const set = (fields: Partial<MedicineDraft>) => onChange(editDraft(draft, fields));
  const { remind, remindTimes, anyCount } = draft;
  const missing = missingReminders(draft);

  const addTime = (time: string) => {
    if (remindTimes.includes(time)) {
      setTimeError(t('medicineSteps.timeAlreadyAdded', { time: timeLabel(t, time) }));
      return;
    }
    if (remindTimes.length >= MAX_TIMES) {
      setTimeError(t('medicineSteps.maxTimes', { count: MAX_TIMES }));
      return;
    }
    set({ remindTimes: [...remindTimes, time].sort() });
    setTimeError(null);
  };
  const picker = useTimePicker({ title: t('medicineSteps.reminderTime'), onPick: addTime });

  return (
    <>
      <ChoiceButtons
        label={t('medicineSteps.reminder')}
        options={[
          { value: 'off' as const, label: t('medicineSteps.reminderOff') },
          { value: 'on' as const, label: t('medicineSteps.reminderDaily') },
        ]}
        value={remind ? 'on' : 'off'}
        onChange={(choice) => {
          setTimeError(null);
          set(
            choice === 'off'
              ? { remind: false }
              : { remind: true, remindTimes: fillReminderTimes(remindTimes, anyCount) }
          );
        }}
      />
      {remind ? (
        <>
          <TimeChips
            times={remindTimes}
            suggestions={COMMON_TIMES.filter((common) => !remindTimes.includes(common))}
            label={(time) => timeLabel(t, time)}
            onAdd={addTime}
            onRemove={(time) => {
              setTimeError(null);
              set({ remindTimes: remindTimes.filter((other) => other !== time) });
            }}
            otherDisabled={remindTimes.length >= MAX_TIMES}
            onOther={() => {
              setTimeError(null);
              picker.open(nextQuarterHour());
            }}
            removal={(time) => ({
              question: t('medicineSteps.removeReminder', { time: timeLabel(t, time) }),
            })}
          />
          {picker.sheet}
          {missing > 0 ? (
            <FormError
              message={t('medicineSteps.reminderTimesHint', { count: anyCount })}
            />
          ) : (
            <ThemedText type="small" themeColor="textSecondary">
              {t('medicineSteps.reminderTimesHint', { count: anyCount })}
            </ThemedText>
          )}
          <FormError message={timeError} />
        </>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          {t('medicineSteps.reminderOffHint')}
        </ThemedText>
      )}
    </>
  );
}

/** "Does the dose change over the days?" and its steps. */
function DoseStepsFields({ draft, onChange }: StepFieldsProps) {
  const { t } = useTranslation();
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
      <ToggleRow
        label={t('medicineSteps.doseChanges')}
        detail={t('medicineSteps.doseChangesHint')}
        labelType="defaultBold"
        value={draft.stepsOn}
        onChange={setStepsOn}
      />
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
              label={t('medicineSteps.addStep')}
              icon="add"
              variant="secondary"
              onPress={() => set({ steps: [...draft.steps, newStepDraft()] })}
            />
          ) : null}
          <View style={[styles.safety, { backgroundColor: theme.warningSoft }]} accessible>
            <Icon name="warning" size={20} color={theme.warning} />
            <ThemedText type="small" themeColor="warningText" style={styles.flex}>
              {t('medicineSteps.stepsSafety')}
            </ThemedText>
          </View>
        </>
      ) : null}
    </FieldGroup>
  );
}

const dailyLength = (t: TFunction): { value: LengthKind; label: string }[] => [
  { value: 'count', label: t('medicineSteps.numberOfDays') },
  { value: 'ongoing', label: t('medicineSteps.ongoing') },
];
const customLength = (t: TFunction): { value: LengthKind; label: string }[] => [
  { value: 'count', label: t('medicineSteps.daysOrWeeks') },
  { value: 'ongoing', label: t('medicineSteps.ongoing') },
];
const asNeededLength = (t: TFunction): { value: LengthKind; label: string }[] => [
  { value: 'ongoing', label: t('medicineSteps.ongoing') },
  { value: 'until', label: t('medicineSteps.untilADate') },
];
const unitChoices = (t: TFunction): { value: 'days' | 'weeks'; label: string }[] => [
  { value: 'days', label: t('medicineSteps.days') },
  { value: 'weeks', label: t('medicineSteps.weeks') },
];

/**
 * Step 4, for one medicine: how long (days for every day; days or weeks for a custom
 * schedule; an optional "until" date when needed; or ongoing), from which start date, and
 * the end date that comes out of it. With dose steps the steps set the length.
 */
export function HowLongFields({ draft, onChange }: StepFieldsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const set = (fields: Partial<MedicineDraft>) => onChange(editDraft(draft, fields));
  const end = draftEndDate(t, draft);
  const steps = usesSteps(draft);
  const total = stepTotal(draft);
  const ongoing = !steps && draft.length === 'ongoing';

  return (
    <FieldGroup>
        {steps ? (
          <View style={styles.locked} accessible>
            <View style={styles.lockedTitle}>
              <ThemedText type="defaultBold" style={styles.flex}>
                {t('medicineSteps.howLong')}
              </ThemedText>
              <Chip label={t('medicineSteps.setBySteps')} symbol="●" tone="brand" />
            </View>
            <ThemedText type="item">
              {total > 0 ? t('medicineSteps.daysInAll', { count: total }) : t('medicineSteps.notSetYet')}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('medicineSteps.stepsAddUp')}
            </ThemedText>
          </View>
        ) : draft.how === 'asNeeded' ? (
          <PleaseCheck active={draft.check.includes('durationDays')}>
            <ChoiceButtons
              label={t('medicineSteps.howLong')}
              options={asNeededLength(t)}
              value={draft.length}
              onChange={(length) => {
                if (length === 'until' && !draft.untilDate) {
                  const today = toLocalIsoDate(new Date());
                  set({ length, untilDate: draft.startDate > today ? draft.startDate : today });
                } else {
                  set({ length });
                }
              }}
            />
            {draft.length === 'until' ? (
              <DateField
                label={t('medicineSteps.until')}
                value={draft.untilDate}
                minimum={draft.startDate}
                onChange={(untilDate) => set({ untilDate })}
              />
            ) : null}
          </PleaseCheck>
        ) : (
          <PleaseCheck active={draft.check.includes('durationDays')}>
            <ChoiceButtons
              label={t('medicineSteps.howLong')}
              options={draft.how === 'daily' ? dailyLength(t) : customLength(t)}
              value={draft.length}
              onChange={(length) => set({ length })}
            />
            {draft.length === 'count' ? (
              <View style={styles.countRow}>
                <View style={styles.countField}>
                  <TextField
                    label={
                      draft.how === 'daily' || draft.countUnit === 'days'
                        ? t('medicineSteps.numberOfDays')
                        : t('medicineSteps.numberOfWeeks')
                    }
                    value={draft.countText}
                    onChangeText={(countText) => set({ countText })}
                    keyboardType="number-pad"
                    returnKeyType="done"
                    maxLength={4}
                  />
                </View>
                {draft.how === 'custom' ? (
                  <View style={styles.countUnit}>
                    <ChoiceButtons
                      label={t('medicineSteps.in')}
                      options={unitChoices(t)}
                      value={draft.countUnit}
                      onChange={(countUnit) => set({ countUnit })}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
          </PleaseCheck>
        )}
        <DateField
          label={t('medicineSteps.startDate')}
          value={draft.startDate}
          onChange={(startDate) => set({ startDate })}
        />
        <View style={styles.endLine} accessibilityLiveRegion="polite">
          <Icon name="today" size={20} color={theme.text} />
          <ThemedText type="defaultBold">
            {ongoing
              ? t('medicineSteps.ongoingNoEnd')
              : end
                ? t('medicineSteps.ends', { date: formatWeekdayDay(t, end) })
                : t('medicineSteps.ends', { date: '—' })}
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
  const { t } = useTranslation();
  const input = validateMedicineDraft(t, draft);
  const schedule = draftSchedule(draft);
  const ready = typeof input !== 'string';
  return (
    <FieldGroup>
      <View style={styles.summaryTitle}>
        <MedicineIcon id={draft.id} />
        <ThemedText type="defaultBold" style={styles.flex}>
          {title ?? t('medicineSteps.checkBeforeSaving')}
        </ThemedText>
      </View>
      {ready ? (
        <ThemedText accessibilityLiveRegion="polite">{medicineSummary(t, input)}</ThemedText>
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
  const { t } = useTranslation();
  const theme = useTheme();
  const fill = theme[useControlFill('backgroundElement')];
  const [confirming, setConfirming] = useState(false);
  // Next on the step's dose goes to its days.
  const daysRef = useRef<TextInputInstance>(null);
  const n = index + 1;
  const amount = step.amount.trim();
  const days = step.daysText.trim();
  return (
    <View style={[styles.step, { borderColor: fill }]}>
      {confirming ? (
        <ConfirmDialog
          question={t('medicineSteps.removeStep', { n })}
          detail={
            amount && days
              ? t('medicineSteps.removeStepDetail', { amount, count: Number(days) || 0, days })
              : t('medicineSteps.removeStepDetailEmpty')
          }
          confirmLabel={t('removable.remove')}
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
          {index === 0 ? t('medicineSteps.stepOne') : t('medicineSteps.thenStep', { n })}
        </ThemedText>
        <IconButton
          icon="up"
          label={t('medicineSteps.moveUp', { n })}
          disabled={index === 0}
          onPress={() => onMove(-1)}
        />
        <IconButton
          icon="down"
          label={t('medicineSteps.moveDown', { n })}
          disabled={index === count - 1}
          onPress={() => onMove(1)}
        />
        <IconButton
          icon="close"
          label={t('medicineSteps.removeStepLabel', { n })}
          danger
          onPress={() => setConfirming(true)}
        />
      </View>
      <View style={styles.stepFields}>
        <View style={styles.stepAmount}>
          <TextField
            label={t('medicineSteps.dose')}
            value={step.amount}
            onChangeText={(amount) => onChange({ amount })}
            placeholder={t('medicineSteps.dosePlaceholder')}
            accessibilityLabel={t('medicineSteps.doseForStep', { n })}
            maxLength={40}
            next={daysRef}
          />
        </View>
        <View style={styles.stepDays}>
          <TextField
            ref={daysRef}
            returnKeyType="done"
            label={t('medicineSteps.days')}
            value={step.daysText}
            onChangeText={(daysText) => onChange({ daysText })}
            placeholder={t('medicineSteps.example', { value: '3' })}
            accessibilityLabel={t('medicineSteps.daysForStep', { n })}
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
      style={({ pressed }) => [styles.iconButton, pressed && styles.dim]}>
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
    borderRadius: Radius.card,
  },
  field: {
    gap: Spacing.two,
  },
  amount: {
    gap: Spacing.twoHalf,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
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
  summaryTitle: { flexDirection: 'row', gap: Spacing.two, alignItems: 'center' },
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
    borderRadius: Radius.input,
  },
});
