import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
import { DabbaStrip } from '@/components/dabba-strip';
import { DoseSections } from '@/components/dose-sections';
import { FlagSuggestions } from '@/components/flag-suggestions';
import { MedicineWarningBadge } from '@/components/health-warning';
import { OutcomeForm } from '@/components/outcome';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { dabbaAnswer } from '@/data/dabba';
import { groupIntoEpisodes } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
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
 * The current user's own doses for today, with Taken / Skip / Undo, and their medicines.
 * The answer to "Have I taken my medicine?" is the biggest thing on the screen, with the
 * day's dabba under it.
 */
export default function TodayScreen() {
  const theme = useTheme();
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, prescriptions, logs, loaded, error } = useFamilyData();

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
  const header = (
    <ThemedText type="defaultBold" themeColor="textSecondary" accessibilityRole="header">
      {hello}
    </ThemedText>
  );

  if (error || !loaded) {
    return (
      <Screen title="Today" titleNode={header} subtitle={date}>
        <ThemedText themeColor={error ? 'dangerText' : 'textSecondary'}>
          {error ?? 'Loading your medicines…'}
        </ThemedText>
      </Screen>
    );
  }

  if (current.length === 0 && myDoses.length === 0) {
    return (
      <Screen title="Today" titleNode={header} subtitle={date}>
        {outcomeCards}
        <View
          style={[styles.empty, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <Icon name="pill" size={40} color={theme.tint} />
          <ThemedText type="subtitle">Nothing in your dabba yet.</ThemedText>
          <ThemedText themeColor="textSecondary">
            Add a prescription when the doctor gives you one, then each medicine and its
            times. Your doses for each day will show up here.
          </ThemedText>
          <View style={styles.emptyButton}>
            <BigButton label="Add prescription" onPress={addPrescription} />
          </View>
        </View>
      </Screen>
    );
  }

  const answer = dabbaAnswer(myDoses, now, me.graceMinutes, null);

  return (
    <Screen title="Today" titleNode={header}>
      <View style={styles.answer} accessibilityLiveRegion="polite">
        <ThemedText
          type="title"
          themeColor={answer.tone === 'missed' ? 'dangerText' : 'text'}
          accessibilityRole="header">
          {answer.headline}
        </ThemedText>
        {answer.next ? <ThemedText type="subtitle">{answer.next}</ThemedText> : null}
      </View>

      <DabbaStrip doses={myDoses} now={now} graceMinutes={me.graceMinutes} lid={date} />

      {outcomeCards}

      <FlagSuggestions />

      <View style={styles.doses}>
        <DoseSections
          doses={myDoses}
          now={now}
          graceMinutes={me.graceMinutes}
          emptyText="No doses due today."
        />
      </View>

      <BigButton label="+ Add prescription" variant="secondary" onPress={addPrescription} />

      {current.length > 0 ? (
        <View style={styles.section}>
          <ThemedText type="subtitle" accessibilityRole="header">
            Your medicines
          </ThemedText>
          <View
            style={[styles.list, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
            {current.map((medicine, i) => (
              <MedicineRow key={medicine.id} medicine={medicine} today={today} first={i === 0} />
            ))}
          </View>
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
        <ThemedText type="defaultBold">{medicine.name}</ThemedText>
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
  empty: {
    alignItems: 'flex-start',
    gap: Spacing.two,
    padding: Spacing.four,
    borderRadius: Radius.large,
    borderWidth: 1,
  },
  answer: {
    gap: Spacing.one,
  },
  doses: {
    marginTop: Spacing.two,
  },
  list: {
    borderRadius: Radius.medium,
    borderWidth: 1,
    overflow: 'hidden',
  },
  emptyButton: {
    alignSelf: 'stretch',
    marginTop: Spacing.two,
  },
  section: {
    gap: Spacing.two,
    marginTop: Spacing.three,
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
