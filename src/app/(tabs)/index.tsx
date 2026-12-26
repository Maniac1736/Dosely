import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AddMenuButton } from '@/components/add-menu';
import { AnytimeStrip } from '@/components/anytime-strip';
import { DoseTimeline } from '@/components/dose-timeline';
import { FadeOnChange } from '@/components/fade-on-change';
import { FlagSuggestions } from '@/components/flag-suggestions';
import { FormError } from '@/components/form-error';
import { AllDone, NeedsActionCard, NextDoseCard } from '@/components/needs-action-card';
import { NotDueToday } from '@/components/not-due-today';
import { OutcomeForm } from '@/components/outcome';
import { PeriodTiles } from '@/components/period-tiles';
import { RemindersBlockedBanner } from '@/components/reminders-banner';
import { Screen } from '@/components/screen';
import { StartCard } from '@/components/start-card';
import { TodayHero } from '@/components/today-hero';
import { ThemedText } from '@/components/themed-text';
import { timelineStatus } from '@/components/timeline-item';
import { WaterCard } from '@/components/water-card';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { useDoseReminders } from '@/data/dose-reminder-data';
import type { TodayTarget } from '@/data/dose-reminders';
import { hasDueTime } from '@/data/dose-timing';
import { groupIntoEpisodes } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { formatToday, periodPhrase, periodTitle, timeOfDay, type TimeOfDay } from '@/data/format';
import { todayMedicineLines } from '@/data/medicine-messages';
import { askOutcomeOnToday } from '@/data/outcomes';
import { usePreferences } from '@/data/preferences';
import { isActive, isoDateOf } from '@/data/schedule';
import { greetingFor, MORNING_START_HOUR, tileFor } from '@/data/time-of-day';
import { todayDoses } from '@/data/today-doses';
import { useWater } from '@/data/water-data';
import { useDoseAction } from '@/hooks/use-dose-action';
import { useNow } from '@/hooks/use-now';
import { useTimeOfDay } from '@/hooks/use-time-of-day';
import { notificationsSupported } from '@/lib/notifications';

const addPrescription = () => router.push('/prescription-new');
const seeHistory = () => router.push('/history');

/**
 * The current user's own doses for today. The header greets you and answers "how am I
 * doing?" with a bar per dose; three tiles show the morning, afternoon and night, each
 * coloured by its own doses; a floating card shows the most urgent dose of the day while
 * one is missed or due, or the all-done medallion once nothing is left; then the doses of
 * the chosen tile, and an Anytime strip for medicines with no set time. Your medicines
 * list is on Profile.
 *
 * The header art and greeting always follow the clock; choosing a tile changes only the
 * tiles and the list.
 *
 * Opened from a dose reminder, the dose's tile is chosen and the dose highlighted with its
 * buttons open. A small banner says so when reminders can't show because notifications are off.
 */
export default function TodayScreen() {
  const { t } = useTranslation();
  const now = useNow();
  const partOfDay = useTimeOfDay(now);
  const currentTile = tileFor(partOfDay);
  const me = useCurrentUser();
  const { settings: waterSettings, loaded: waterLoaded } = useWater();
  const waterOn = waterSettings.enabled;
  const { medicines, prescriptions, logs, loaded, error } = useFamilyData();
  const { changeStatus, error: actionError } = useDoseAction();
  const reminders = useDoseReminders();
  const remindersOn = usePreferences().doseReminders.enabled;

  // The tile for the time now is chosen when the app opens, when it comes back to the
  // foreground and when the part of the day changes; a tap chooses another until then.
  const [picked, setPicked] = useState<{ tile: TimeOfDay; when: TimeOfDay } | null>(null);
  const pickedTile = picked && picked.when === currentTile ? picked.tile : currentTile;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setPicked(null);
    });
    return () => subscription.remove();
  }, []);

  const today = isoDateOf(now);
  const beforeMorning = new Date(now).getHours() < MORNING_START_HOUR;
  const { day: myDoses, tiles: timed, lastNight, laterToday } = useMemo(
    () => todayDoses(medicines, logs, me.uid, today, beforeMorning),
    [medicines, logs, me.uid, today, beforeMorning]
  );
  const lines = useMemo(() => todayMedicineLines(t, myDoses, logs), [t, myDoses, logs]);
  const nightLines = useMemo(() => todayMedicineLines(t, lastNight, logs), [t, lastNight, logs]);
  // The dose a reminder opened Today for: kept here, so the target can be cleared once
  // Today has it (see below), and highlighted while it is still to take, until another tile
  // is chosen. A new tap, even on the same dose, replaces it.
  const { target, clearTarget } = reminders;
  const [shown, setShown] = useState<{ from: TodayTarget; doseId: string } | null>(null);
  if (target?.kind === 'dose' && shown?.from !== target) setShown({ from: target, doseId: target.doseId });
  const targetDose = shown
    ? ([...myDoses, ...lastNight].find((d) => d.id === shown.doseId && d.status === 'pending') ?? null)
    : null;
  const targetTile =
    targetDose && !targetDose.medicine.anyTime && timed.includes(targetDose)
      ? timeOfDay(targetDose.scheduledAt)
      : null;
  const selected = targetTile ?? pickedTile;
  // Once Today has the dose (highlighted and scrolled to by its row, see TimelineItem), the
  // target is done with. A water reminder's tap scrolls to the water card (see WaterCard),
  // unless the water reminder is off now.
  useEffect(() => {
    if (target?.kind === 'dose' && shown?.from === target && loaded) clearTarget();
    if (target?.kind === 'water' && waterLoaded && !waterOn) clearTarget();
  }, [target, shown, loaded, waterLoaded, waterOn, clearTarget]);
  const viewingLastNight = beforeMorning && selected === 'Night';
  // Active medicines: still being taken (ongoing and "when needed" ones included) or not
  // started yet. Finished ones are in History; the list itself is on Profile.
  const mine = medicines.filter((m) => m.ownerUid === me.uid);
  // Not finished (a course ends on its last due day) and not stopped.
  const current = mine
    .filter((m) => isActive(m, today))
    .sort((a, b) => a.name.localeCompare(b.name));
  // "Only when needed" medicines that can be taken today: their own section, never missed.
  const whenNeeded = current.filter((m) => m.schedule.type === 'asNeeded' && m.startDate <= today);
  // Medicines taken on some days only, with nothing due today: shown with their next day.
  const blocked =
    notificationsSupported &&
    remindersOn &&
    reminders.permission === 'denied' &&
    current.some((m) => hasDueTime({ medicine: m }));
  const notToday = current.filter(
    (m) =>
      m.schedule.type !== 'asNeeded' &&
      m.schedule.type !== 'daily' &&
      !myDoses.some((d) => d.medicine.id === m.id)
  );

  // Finished treatments to ask "How did it go?" about. Ongoing medicines never ask.
  const askAbout = groupIntoEpisodes(
    t,
    medicines.filter((m) => m.ownerUid === me.uid),
    prescriptions.filter((p) => p.ownerUid === me.uid)
  ).filter((episode) => askOutcomeOnToday(episode, logs, now, me.graceMinutes));
  const outcomeCards = askAbout.map((episode) =>
    episode.prescription ? (
      <OutcomeForm key={episode.id} episode={{ ...episode, prescription: episode.prescription }} card />
    ) : null
  );

  const firstName = me.name.trim().split(/\s+/)[0];
  const water = waterOn ? (
    <WaterCard reveal={target?.kind === 'water'} onRevealed={clearTarget} />
  ) : null;
  const date = formatToday(t, new Date(now));
  // The sky card: "Good morning," over your name, as big as it gets (just the greeting if
  // there is no name), the date, and the day's ring once there are doses. The "+" (Add
  // prescription or Water reminder) sits level with the greeting.
  const title = firstName || greetingFor(t, partOfDay);
  const skyCard = (statuses?: ReturnType<typeof timelineStatus>[]) => (
    <TodayHero
      part={partOfDay}
      kicker={firstName ? t('today.greetingKicker', { greeting: greetingFor(t, partOfDay) }) : undefined}
      title={title}
      date={date}
      statuses={statuses}
      action={<AddMenuButton />}
    />
  );
  const headerProps = { title, hero: skyCard() };

  if (error || !loaded) {
    return (
      <Screen {...headerProps}>
        <ThemedText themeColor={error ? 'dangerText' : 'textSecondary'}>
          {error ?? t('today.loading')}
        </ThemedText>
      </Screen>
    );
  }

  // No active medicine: one big card instead of the tiles and list. Its button goes
  // straight to Add prescription. A new medicine brings everything back on the next render.
  if (current.length === 0 && myDoses.length === 0 && lastNight.length === 0) {
    return (
      <Screen {...headerProps}>
        {outcomeCards}
        <StartCard
          kind={mine.length === 0 ? 'new' : 'finished'}
          onAdd={addPrescription}
          onSeeHistory={seeHistory}
        />
        {water}
      </Screen>
    );
  }

  const sorted = myDoses;
  const statuses = sorted.map((d) => timelineStatus(d, now, me.graceMinutes));
  // Missed first, earliest first, then anything due now.
  const needsAction = [
    ...sorted.filter((_, i) => statuses[i] === 'missed'),
    ...sorted.filter((_, i) => statuses[i] === 'due'),
  ];
  const urgent = needsAction[0];
  const taken = sorted.filter((d) => d.status === 'taken').length;
  const allSettled = sorted.length > 0 && sorted.every((d) => d.status !== 'pending');
  // Doses at set times go in the tiles; any-time ones in the Anytime strip.
  const anyTime = sorted.filter((d) => d.medicine.anyTime);
  const inSelected = timed.filter((d) => timeOfDay(d.scheduledAt) === selected);
  // The urgent dose is in the card, so it is not listed twice.
  const listed = inSelected.filter((d) => d.id !== urgent?.id);
  const anyTimeListed = anyTime.filter((d) => d.id !== urgent?.id);
  // Where the card's dose is from, when that is not the tile being looked at.
  const urgentTile = urgent && !urgent.medicine.anyTime ? timeOfDay(urgent.scheduledAt) : null;
  const from = urgentTile && urgentTile !== selected ? t('today.from', { period: periodPhrase(t, urgentTile) }) : undefined;

  // "All done for this morning": the part of the day it is now had doses, and none is left.
  const period = currentTile;
  const inPeriod = timed.filter((d) => timeOfDay(d.scheduledAt) === period);
  const periodDone = inPeriod.length > 0 && inPeriod.every((d) => d.status !== 'pending');
  const next = sorted.find((_, i) => statuses[i] === 'upcoming') ?? null;

  const hero = urgent ? (
    <NeedsActionCard
      key={urgent.id}
      dose={urgent}
      kind={statuses[sorted.indexOf(urgent)] === 'missed' ? 'missed' : 'due'}
      more={needsAction.length - 1}
      from={from}
      onChangeStatus={(status, skip) => changeStatus(urgent, status, skip)}
    />
  ) : allSettled || periodDone ? (
    <AllDone
      scope={allSettled && !(beforeMorning && periodDone) ? 'today' : 'period'}
      beforeMorning={beforeMorning}
      period={period}
      taken={taken}
      total={sorted.length}
      next={allSettled ? null : next}
      nextLine={next && !allSettled && !beforeMorning ? lines.get(next.id) : undefined}
    />
  ) : beforeMorning && !lastNight.length && next ? (
    <NextDoseCard dose={next} beforeMorning />
  ) : null;

  return (
    <Screen title={title} hero={skyCard(statuses)}>
      {blocked ? <RemindersBlockedBanner /> : null}

      {timed.length > 0 ? (
        <PeriodTiles
          doses={timed}
          now={now}
          graceMinutes={me.graceMinutes}
          selected={selected}
          onSelect={(tile) => {
            clearTarget();
            setShown(null);
            setPicked({ tile, when: currentTile });
          }}
        />
      ) : null}

      {hero}
      <FormError message={actionError} />

      {outcomeCards}

      <FlagSuggestions />

      {timed.length > 0 ? (
        <View style={styles.section}>
          <FadeOnChange value={selected}>
            <DoseTimeline
              heading={viewingLastNight ? t('today.lastNight') : periodTitle(t, selected)}
              doses={listed}
              lines={viewingLastNight ? nightLines : lines}
              highlightId={targetDose?.id}
              now={now}
              graceMinutes={me.graceMinutes}
              emptyText={
                inSelected.length > 0
                  ? t('today.nothingElse', { period: periodPhrase(t, selected) })
                  : viewingLastNight
                    ? t('today.noneLastNight')
                    : t('today.noneIn', { period: periodPhrase(t, selected) })
              }
            />
          </FadeOnChange>
        </View>
      ) : laterToday.length === 0 ? (
        <ThemedText themeColor="textSecondary" style={styles.section}>
          {anyTime.length > 0 || whenNeeded.length > 0
            ? t('today.noSetTimes')
            : t('today.noDoses')}
        </ThemedText>
      ) : null}

      {laterToday.length > 0 && (viewingLastNight || lastNight.length === 0) ? (
        <View style={styles.section}>
          <DoseTimeline
            heading={t('today.laterToday')}
            doses={laterToday}
            highlightId={targetDose?.id}
            now={now}
            graceMinutes={me.graceMinutes}
          />
        </View>
      ) : null}

      <NotDueToday medicines={notToday} today={today} />

      {water}

      <AnytimeStrip
        doses={anyTimeListed}
        highlightId={targetDose?.id}
        lines={lines}
        whenNeeded={whenNeeded}
        logs={logs}
        now={now}
        graceMinutes={me.graceMinutes}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: Spacing.two,
  },
});
