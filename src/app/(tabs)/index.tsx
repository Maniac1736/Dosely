import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { BigButton } from '@/components/big-button';
import { DoseSections } from '@/components/dose-sections';
import { FlagSuggestions } from '@/components/flag-suggestions';
import { MedicineWarningBadge } from '@/components/health-warning';
import { OutcomeForm } from '@/components/outcome';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/current-user';
import { groupIntoEpisodes } from '@/data/episodes';
import { useFamilyData } from '@/data/family-data';
import { formatDay, formatTime, formatToday, withFoodLabel } from '@/data/format';
import { medicineWarnings } from '@/data/health-warnings';
import { askOutcomeOnToday } from '@/data/outcomes';
import { courseEndDate, isoDateOf, memberDosesOn } from '@/data/schedule';
import { useSession } from '@/data/session';
import type { Medicine } from '@/data/types';
import { useNow } from '@/hooks/use-now';
import { useShadows, useTheme } from '@/hooks/use-theme';

const addPrescription = () => router.push('/prescription-new');
const editMedicine = (id: string) => router.push({ pathname: '/medicine-form', params: { id } });

/** The current user's own doses for today, with Taken / Skip / Undo, and their medicines. */
export default function TodayScreen() {
  const theme = useTheme();
  const shadows = useShadows();
  const now = useNow();
  const me = useCurrentUser();
  const { medicines, prescriptions, logs, loaded, error } = useFamilyData();

  const today = isoDateOf(now);
  const myDoses = memberDosesOn(medicines, logs, me.uid, today);
  const takenCount = myDoses.filter((d) => d.status === 'taken').length;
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

  const subtitle =
    myDoses.length > 0
      ? `${formatToday(new Date(now))} · ${takenCount} of ${myDoses.length} taken`
      : formatToday(new Date(now));

  if (error || !loaded) {
    return (
      <Screen title="Today" subtitle={subtitle}>
        <ThemedText themeColor={error ? 'dangerText' : 'textSecondary'}>
          {error ?? 'Loading your medicines…'}
        </ThemedText>
      </Screen>
    );
  }

  if (current.length === 0 && myDoses.length === 0) {
    return (
      <Screen title="Today" subtitle={subtitle}>
        {outcomeCards}
        <View style={[styles.empty, { backgroundColor: theme.backgroundElement, boxShadow: shadows.card }]}>
          <Icon name="pill" size={40} color={theme.tint} />
          <ThemedText type="subtitle">No medicines yet.</ThemedText>
          <ThemedText themeColor="textSecondary">
            Add your first medicine: start with its prescription, then add each medicine and
            its times. Your doses for each day will show up here.
          </ThemedText>
          <View style={styles.emptyButton}>
            <BigButton label="Add prescription" onPress={addPrescription} />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen title="Today" subtitle={subtitle}>
      <BigButton label="+ Add prescription" onPress={addPrescription} />

      {outcomeCards}

      <FlagSuggestions />

      <DoseSections
        doses={myDoses}
        now={now}
        graceMinutes={me.graceMinutes}
        emptyText="No doses due today."
      />

      {current.length > 0 ? (
        <View style={styles.section}>
          <ThemedText type="subtitle" accessibilityRole="header">
            My medicines
          </ThemedText>
          {current.map((medicine) => (
            <MedicineRow key={medicine.id} medicine={medicine} today={today} />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

/** One of my medicines, with its times. Tap to edit or delete it. */
function MedicineRow({ medicine, today }: { medicine: Medicine; today: string }) {
  const theme = useTheme();
  const shadows = useShadows();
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
  const details = [medicine.strength, times, withFoodLabel(medicine.withFood), when]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${medicine.name}. ${details}${warnings.length > 0 ? '. Warning: matches your allergies or flagged medicines' : ''}`}
      accessibilityHint="Opens it to edit or delete"
      onPress={() => editMedicine(medicine.id)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border, boxShadow: shadows.card },
        pressed && styles.pressed,
      ]}>
      <View style={styles.rowText}>
        <ThemedText type="defaultBold">{medicine.name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {details}
        </ThemedText>
        <MedicineWarningBadge matches={warnings} />
        {medicine.problem ? (
          <ThemedText type="small" themeColor="textSecondary">
            For: {medicine.problem}
          </ThemedText>
        ) : null}
      </View>
      <ThemedText type="smallBold" themeColor="tint">
        Edit ›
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
    borderRadius: Radius.medium,
    borderWidth: 1.5,
  },
  rowText: {
    flex: 1,
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
});
