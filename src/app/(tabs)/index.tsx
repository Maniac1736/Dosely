import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { DoseTimeline } from '@/components/dose-timeline';
import { EmptyState } from '@/components/empty-state';
import { FlagSuggestions } from '@/components/flag-suggestions';
import { FormError } from '@/components/form-error';
import { AllDoneCard, NeedsActionCard } from '@/components/needs-action-card';
import { OutcomeForm } from '@/components/outcome';
import { ProgressRing } from '@/components/progress-ring';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { timelineStatus } from '@/components/timeline-item';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { groupIntoEpisodes } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { dataErrorMessage } from '@/data/firebase-errors';
import { formatToday } from '@/data/format';
import { askOutcomeOnToday } from '@/data/outcomes';
import { courseEndDate, isoDateOf, memberDosesOn } from '@/data/schedule';
import { useNow } from '@/hooks/use-now';

const addPrescription = () => router.push('/prescription-new');

function greeting(now: number): string {
  const hour = new Date(now).getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

/**
 * The current user's own doses for today. The header answers "how am I doing?" with a
 * progress ring; a dark card overlapping it shows the most urgent dose while one is missed
 * or due; the rest of the day is a timeline. Your medicines list is on Profile.
 */
export default function TodayScreen() {
  const now = useNow();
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
      const end = courseEndDate(m);
      return end === null || end >= today;
    })
    .sort((a, b) => a.name.localeCompare(b.name));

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
  const hello = firstName ? `${greeting(now)}, ${firstName}` : greeting(now);
  const date = formatToday(new Date(now));

  if (error || !loaded) {
    return (
      <Screen title={hello} kicker={date}>
        <ThemedText themeColor={error ? 'dangerText' : 'textSecondary'}>
          {error ?? 'Loading your medicines…'}
        </ThemedText>
      </Screen>
    );
  }

  if (current.length === 0 && myDoses.length === 0) {
    return (
      <Screen title={hello} kicker={date}>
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

  const overlap = urgent ? (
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
  ) : allSettled ? (
    <AllDoneCard taken={taken} total={sorted.length} />
  ) : undefined;

  return (
    <Screen
      title={hello}
      kicker={date}
      headerRight={
        sorted.length > 0 ? <ProgressRing value={taken} total={sorted.length} caption="taken" /> : null
      }
      overlap={overlap}>
      <FormError message={actionError} />

      {outcomeCards}

      <FlagSuggestions />

      {rest.length > 0 || sorted.length === 0 ? (
        <View style={styles.section}>
          <ThemedText type="section" accessibilityRole="header">
            {urgent ? 'Rest of today' : "Today's doses"}
          </ThemedText>
          <DoseTimeline
            doses={rest}
            now={now}
            graceMinutes={me.graceMinutes}
            emptyText="No doses due today."
          />
        </View>
      ) : null}

      <Button label="Add prescription" icon="add" variant="secondary" onPress={addPrescription} />

    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.twoHalf,
    marginTop: Spacing.two,
  },
});
