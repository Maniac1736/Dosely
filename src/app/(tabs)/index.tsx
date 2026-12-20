import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { DayProgress } from '@/components/day-progress';
import { DoseTimeline } from '@/components/dose-timeline';
import { EmptyState } from '@/components/empty-state';
import { FlagSuggestions } from '@/components/flag-suggestions';
import { FormError } from '@/components/form-error';
import { AllDone, NeedsActionCard } from '@/components/needs-action-card';
import { NotDueToday } from '@/components/not-due-today';
import { OutcomeForm } from '@/components/outcome';
import { PeriodTiles } from '@/components/period-tiles';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { timelineStatus } from '@/components/timeline-item';
import { WhenNeeded } from '@/components/when-needed';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { groupIntoEpisodes } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { formatToday, timeOfDay } from '@/data/format';
import { askOutcomeOnToday } from '@/data/outcomes';
import { isoDateOf, lastDueDate, memberDosesOn } from '@/data/schedule';
import { greetingFor, tileFor } from '@/data/time-of-day';
import { useNow } from '@/hooks/use-now';
import { useTimeOfDay } from '@/hooks/use-time-of-day';

const addPrescription = () => router.push('/prescription-new');

/**
 * The current user's own doses for today. The header greets you and answers "how am I
 * doing?" with a bar per dose; three tiles show the morning, afternoon and night; a
 * floating card shows the most urgent dose while one is missed or due, or the all-done
 * medallion once nothing is left; then the day's doses. Your medicines list is on Profile.
 */
export default function TodayScreen() {
  const now = useNow();
  const partOfDay = useTimeOfDay(now);
  const me = useCurrentUser();
  const { medicines, prescriptions, logs, loaded, error, setDoseStatus } = useFamilyData();
  const [actionError, setActionError] = useState<string | null>(null);

  const today = isoDateOf(now);
  const myDoses = memberDosesOn(medicines, logs, me.uid, today);
  // Medicines still being taken or not started yet (finished ones are in History). Only
  // used to choose the empty state here; the list itself is on Profile.
  const current = medicines
    .filter((m) => m.ownerUid === me.uid)
    .filter((m) => {
      // A course ends on its last due day, not its last calendar day.
      const end = lastDueDate(m);
      return end === null || end >= today;
    })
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
  const headerProps = {
    title: firstName || greetingFor(partOfDay),
    kicker: firstName ? `${greetingFor(partOfDay)},` : undefined,
    large: true,
  };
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

  if (current.length === 0 && myDoses.length === 0) {
    return (
      <Screen {...headerProps} subtitle={date}>
        {outcomeCards}
        <EmptyState
          icon="pill"
          title="Nothing in your dabba yet"
          body="Add a prescription when the doctor gives you one, then each medicine and its times. Your doses for each day will show up here."
          action={{ label: 'Add prescription', onPress: addPrescription }}
        />
      </Screen>
    );
  }

  const sorted = [...myDoses].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const statuses = sorted.map((d) => timelineStatus(d, now, me.graceMinutes));
  // Missed first, earliest first, then anything due now.
  const needsAction = [
    ...sorted.filter((_, i) => statuses[i] === 'missed'),
    ...sorted.filter((_, i) => statuses[i] === 'due'),
  ];
  const urgent = needsAction[0];
  const taken = sorted.filter((d) => d.status === 'taken').length;
  const allSettled = sorted.length > 0 && sorted.every((d) => d.status !== 'pending');
  const rest = urgent ? sorted.filter((d) => d.id !== urgent.id) : sorted;

  // "All done for this morning": the part of the day it is now had doses, and none is left.
  const period = tileFor(partOfDay);
  const inPeriod = sorted.filter((d) => !d.medicine.anyTime && timeOfDay(d.scheduledAt) === period);
  const periodDone = inPeriod.length > 0 && inPeriod.every((d) => d.status !== 'pending');
  const next = sorted.find((_, i) => statuses[i] === 'upcoming') ?? null;

  const hero = urgent ? (
    <NeedsActionCard
      key={urgent.id}
      dose={urgent}
      kind={statuses[sorted.indexOf(urgent)] === 'missed' ? 'missed' : 'due'}
      more={needsAction.length - 1}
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
      {sorted.length > 0 ? (
        <PeriodTiles
          doses={sorted}
          now={now}
          current={period}
          graceMinutes={me.graceMinutes}
        />
      ) : null}

      {hero}
      <FormError message={actionError} />

      {outcomeCards}

      <FlagSuggestions />

      {rest.length > 0 || sorted.length === 0 ? (
        <View style={styles.section}>
          <DoseTimeline
            doses={rest}
            now={now}
            graceMinutes={me.graceMinutes}
            emptyText={whenNeeded.length > 0 ? 'No doses at set times today.' : 'No doses due today.'}
          />
        </View>
      ) : null}

      <WhenNeeded medicines={whenNeeded} logs={logs} now={now} />

      <NotDueToday medicines={notToday} today={today} />

      <Button label="Add prescription" icon="add" variant="secondary" onPress={addPrescription} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  progress: {
    gap: Spacing.one,
  },
  section: {
    marginTop: Spacing.two,
  },
});
