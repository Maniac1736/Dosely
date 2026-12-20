import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { AddMenuButton } from '@/components/add-menu';
import { AnytimeStrip } from '@/components/anytime-strip';
import { DayProgress } from '@/components/day-progress';
import { DoseTimeline } from '@/components/dose-timeline';
import { FadeOnChange } from '@/components/fade-on-change';
import { FlagSuggestions } from '@/components/flag-suggestions';
import { FormError } from '@/components/form-error';
import { AllDone, NeedsActionCard } from '@/components/needs-action-card';
import { NotDueToday } from '@/components/not-due-today';
import { OutcomeForm } from '@/components/outcome';
import { PeriodTiles } from '@/components/period-tiles';
import { Screen } from '@/components/screen';
import { StartCard } from '@/components/start-card';
import { ThemedText } from '@/components/themed-text';
import { timelineStatus } from '@/components/timeline-item';
import { WaterCard } from '@/components/water-card';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { groupIntoEpisodes } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { formatToday, PERIOD_PHRASE, periodTitle, timeOfDay, type TimeOfDay } from '@/data/format';
import { todayMedicineLines } from '@/data/medicine-messages';
import { askOutcomeOnToday } from '@/data/outcomes';
import { isActive, isoDateOf, memberDosesOn } from '@/data/schedule';
import { greetingFor, tileFor } from '@/data/time-of-day';
import { useWater } from '@/data/water-data';
import { useNow } from '@/hooks/use-now';
import { useTimeOfDay } from '@/hooks/use-time-of-day';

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
 */
export default function TodayScreen() {
  const now = useNow();
  const partOfDay = useTimeOfDay(now);
  const currentTile = tileFor(partOfDay);
  const me = useCurrentUser();
  const waterOn = useWater().settings.enabled;
  const { medicines, prescriptions, logs, loaded, error, setDoseStatus } = useFamilyData();
  const [actionError, setActionError] = useState<string | null>(null);

  // The tile for the time now is chosen when the app opens, when it comes back to the
  // foreground and when the part of the day changes; a tap chooses another until then.
  const [picked, setPicked] = useState<{ tile: TimeOfDay; when: TimeOfDay } | null>(null);
  const selected = picked && picked.when === currentTile ? picked.tile : currentTile;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setPicked(null);
    });
    return () => subscription.remove();
  }, []);

  const today = isoDateOf(now);
  const myDoses = useMemo(
    () => memberDosesOn(medicines, logs, me.uid, today),
    [medicines, logs, me.uid, today]
  );
  const lines = useMemo(() => todayMedicineLines(myDoses, logs), [myDoses, logs]);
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
  const notToday = current.filter(
    (m) =>
      m.schedule.type !== 'asNeeded' &&
      m.schedule.type !== 'daily' &&
      !myDoses.some((d) => d.medicine.id === m.id)
  );

  // Finished treatments to ask "How did it go?" about. Ongoing medicines never ask.
  const askAbout = groupIntoEpisodes(
    medicines.filter((m) => m.ownerUid === me.uid),
    prescriptions.filter((p) => p.ownerUid === me.uid)
  ).filter((episode) => askOutcomeOnToday(episode, logs, now, me.graceMinutes));
  const outcomeCards = askAbout.map((episode) =>
    episode.prescription ? (
      <OutcomeForm key={episode.id} episode={{ ...episode, prescription: episode.prescription }} card />
    ) : null
  );

  const firstName = me.name.trim().split(/\s+/)[0];
  // "Good morning," over your name, as big as it gets; just the greeting if there is no name.
  // The "+" (Add prescription or Water reminder) sits level with the greeting.
  const headerProps = {
    title: firstName || greetingFor(partOfDay),
    kicker: firstName ? `${greetingFor(partOfDay)},` : undefined,
    large: true,
    headerRight: (
      <View style={styles.add}>
        <AddMenuButton />
      </View>
    ),
  };
  const water = waterOn ? <WaterCard /> : null;
  const date = formatToday(new Date(now));

  if (error || !loaded) {
    return (
      <Screen {...headerProps} subtitle={date}>
        <ThemedText themeColor={error ? 'dangerText' : 'textSecondary'}>
          {error ?? 'Loading your medicines…'}
        </ThemedText>
      </Screen>
    );
  }

  // No active medicine: one big card instead of the tiles and list. Its button goes
  // straight to Add prescription. A new medicine brings everything back on the next render.
  if (current.length === 0 && myDoses.length === 0) {
    return (
      <Screen {...headerProps} subtitle={date}>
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
  const timed = sorted.filter((d) => !d.medicine.anyTime);
  const anyTime = sorted.filter((d) => d.medicine.anyTime);
  const inSelected = timed.filter((d) => timeOfDay(d.scheduledAt) === selected);
  // The urgent dose is in the card, so it is not listed twice.
  const listed = inSelected.filter((d) => d.id !== urgent?.id);
  const anyTimeListed = anyTime.filter((d) => d.id !== urgent?.id);
  // Where the card's dose is from, when that is not the tile being looked at.
  const urgentTile = urgent && !urgent.medicine.anyTime ? timeOfDay(urgent.scheduledAt) : null;
  const from = urgentTile && urgentTile !== selected ? `From ${PERIOD_PHRASE[urgentTile]}` : undefined;

  // "All done for this morning": the part of the day it is now had doses, and none is left.
  const period = currentTile;
  const inPeriod = sorted.filter((d) => !d.medicine.anyTime && timeOfDay(d.scheduledAt) === period);
  const periodDone = inPeriod.length > 0 && inPeriod.every((d) => d.status !== 'pending');
  const next = sorted.find((_, i) => statuses[i] === 'upcoming') ?? null;

  const hero = urgent ? (
    <NeedsActionCard
      key={urgent.id}
      dose={urgent}
      kind={statuses[sorted.indexOf(urgent)] === 'missed' ? 'missed' : 'due'}
      more={needsAction.length - 1}
      from={from}
      onChangeStatus={(status, skip) => {
        setActionError(null);
        setDoseStatus(urgent, status, skip).catch((e) => setActionError(dataErrorMessage(e)));
      }}
    />
  ) : allSettled || periodDone ? (
    <AllDone
      scope={allSettled ? 'today' : 'period'}
      period={period}
      taken={taken}
      total={sorted.length}
      next={allSettled ? null : next}
      nextLine={next && !allSettled ? lines.get(next.id) : undefined}
    />
  ) : null;

  return (
    <Screen
      {...headerProps}
      header={
        <View style={styles.progress}>
          {sorted.length > 0 ? <DayProgress statuses={statuses} /> : null}
          <ThemedText type="small" themeColor="textSecondary">
            {date}
          </ThemedText>
        </View>
      }>
      {timed.length > 0 ? (
        <PeriodTiles
          doses={timed}
          now={now}
          graceMinutes={me.graceMinutes}
          selected={selected}
          onSelect={(tile) => setPicked({ tile, when: currentTile })}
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
              heading={periodTitle(selected)}
              doses={listed}
              lines={lines}
              now={now}
              graceMinutes={me.graceMinutes}
              emptyText={
                inSelected.length > 0
                  ? `Nothing else ${PERIOD_PHRASE[selected]}.`
                  : `No medicines ${PERIOD_PHRASE[selected]}.`
              }
            />
          </FadeOnChange>
        </View>
      ) : (
        <ThemedText themeColor="textSecondary" style={styles.section}>
          {anyTime.length > 0 || whenNeeded.length > 0 ? 'No doses at set times today.' : 'No doses due today.'}
        </ThemedText>
      )}

      <NotDueToday medicines={notToday} today={today} />

      {water}

      <AnytimeStrip
        doses={anyTimeListed}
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
  add: {
    alignSelf: 'flex-start',
  },
  progress: {
    gap: Spacing.one,
  },
  section: {
    marginTop: Spacing.two,
  },
});
