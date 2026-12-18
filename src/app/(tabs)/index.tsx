import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { DoseTimeline } from '@/components/dose-timeline';
import { EmptyState } from '@/components/empty-state';
import { FlagSuggestions } from '@/components/flag-suggestions';
import { FormError } from '@/components/form-error';
import { MedicineWarningBadge } from '@/components/health-warning';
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
import { formatDay, formatTime, formatToday, withFoodLabel } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import { askOutcomeOnToday } from '@/data/outcomes';
import { courseEndDate, isoDateOf, memberDosesOn } from '@/data/schedule';
import { useSession } from '@/data/session';
import type { Medicine } from '@/data/types';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

const addPrescription = () => router.push('/prescription-new');
const editMedicine = (id: string) => router.push({ pathname: '/medicine-form', params: { id } });

function greeting(now: number): string {
  const hour = new Date(now).getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

/**
 * The current user's own doses for today. The header answers "how am I doing?" with a
 * progress ring; a dark card overlapping it shows the most urgent dose while one is missed
 * or due; the rest of the day is a timeline. Then my medicines.
 */
export default function TodayScreen() {
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, prescriptions, logs, loaded, error, setDoseStatus } = useFamilyData();
  const [actionError, setActionError] = useState<string | null>(null);

  const today = isoDateOf(now);
  const myDoses = memberDosesOn(medicines, logs, me.uid, today);
  // Medicines still being taken or not started yet; finished ones are in History.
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

      {current.length > 0 ? (
        <View style={styles.section}>
          <ThemedText type="section" accessibilityRole="header">
            Your medicines
          </ThemedText>
          <Card style={styles.list}>
            {current.map((medicine, i) => (
              <MedicineRow key={medicine.id} medicine={medicine} today={today} first={i === 0} />
            ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

/** One of my medicines, with its times. Tap to edit or delete it. */
function MedicineRow({
  medicine,
  today,
  first,
}: {
  medicine: Medicine;
  today: string;
  first: boolean;
}) {
  const theme = useTheme();
  const { members } = useSession();
  const warnings = medicineWarnings(medicine, members);
  const times = medicine.times.map((t) => formatTime(`0000-00-00T${t}`)).join(', ');
  const end = courseEndDate(medicine);
  const when =
    medicine.startDate > today
      ? `Starts ${formatDay(medicine.startDate)}`
      : end === null
        ? 'Ongoing'
        : `Until ${formatDay(end)}`;
  const dose = [medicine.strength, `at ${times}`].filter(Boolean).join(' ');
  const course = `${withFoodLabel(medicine.withFood)}. ${when}.`;
  const details = `${dose}. ${course}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${medicine.name}. ${details}${warnings.length > 0 ? '. Warning: matches your allergies or flagged medicines' : ''}`}
      accessibilityHint="Opens it to edit or delete"
      onPress={() => editMedicine(medicine.id)}
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopWidth: 1, borderTopColor: theme.border },
        pressed && { backgroundColor: theme.backgroundSelected },
      ]}>
      <View style={styles.rowText}>
        <ThemedText type="item">{medicine.name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {dose}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {course}
        </ThemedText>
        <MedicineWarningBadge matches={warnings} />
        {medicine.problem ? (
          <ThemedText type="small" themeColor="textSecondary">
            For: {medicine.problem}
          </ThemedText>
        ) : null}
      </View>
      <ThemedText type="smallBold" themeColor="tint">
        Edit
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.twoHalf,
    marginTop: Spacing.two,
  },
  list: {
    padding: 0,
    gap: 0,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    minHeight: 56,
  },
  rowText: {
    flex: 1,
    gap: Spacing.half,
  },
});
