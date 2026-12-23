import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Radius, Spacing } from '@/constants/theme';
import { isPastDeadline, memberDoseStatus, type MemberDoseStatus } from '@/data/dose-status';
import { addDays, weekdayName } from '@/data/format';
import { memberDosesOn, type LogIndex } from '@/data/schedule';
import type { Medicine } from '@/data/types';
import { usePersonColor } from '@/hooks/use-person-color';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { Card } from './card';
import { StatusBadge } from './status-badge';
import { ThemedText } from './themed-text';

const DAYS = 7;

export type WeekMember = {
  uid: string;
  /** "You", or their nickname. */
  title: string;
  graceMinutes: number;
};

type MemberWeek = {
  member: WeekMember;
  days: MemberDoseStatus[];
  taken: number;
  due: number;
};

/**
 * Each member's last 7 days, a mark per day: ✓ everything taken, ! something missed, a
 * quiet dot when nothing was due. Today counts only what is already past its deadline.
 * Hidden until somebody has had a dose due this week.
 */
export function FamilyWeek({
  members,
  medicines,
  logs,
  today,
  now,
}: {
  members: WeekMember[];
  medicines: Medicine[];
  logs: LogIndex;
  today: string;
  now: number;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const dates = Array.from({ length: DAYS }, (_, i) => addDays(today, i - (DAYS - 1)));

  const weeks: MemberWeek[] = members.map((member) => {
    let taken = 0;
    let due = 0;
    const days = dates.map((date) => {
      const doses = memberDosesOn(medicines, logs, member.uid, date);
      for (const dose of doses) {
        const settled = dose.status === 'taken' || isPastDeadline(dose, now, member.graceMinutes);
        if (!settled) continue;
        due += 1;
        if (dose.status === 'taken') taken += 1;
      }
      return memberDoseStatus(doses, now, member.graceMinutes);
    });
    return { member, days, taken, due };
  });

  if (weeks.every((w) => w.due === 0)) return null;

  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <ThemedText type="section" accessibilityRole="header">
          {t('familyWeek.title')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('familyWeek.subtitle')}
        </ThemedText>
      </View>

      <View style={styles.days} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {dates.map((date) => {
          const isToday = date === today;
          const weekday = new Date(`${date}T12:00:00`).getDay();
          return (
            <View key={date} style={styles.day}>
              {/* Today is its letter on a filled circle: a word would wrap at large text. */}
              <View style={[styles.letter, isToday && { backgroundColor: theme.primary }]}>
                <ThemedText
                  type={isToday ? 'smallBold' : 'small'}
                  themeColor={isToday ? 'onPrimary' : 'textSecondary'}>
                  {weekdayName(t, weekday, 'narrow')}
                </ThemedText>
              </View>
            </View>
          );
        })}
      </View>

      {weeks.map((week) => (
        <WeekRow key={week.member.uid} week={week} lineColor={theme.border} />
      ))}
    </Card>
  );
}

function WeekRow({ week, lineColor }: { week: MemberWeek; lineColor: string }) {
  const { t } = useTranslation();
  const scale = useFontScale();
  const person = usePersonColor(week.member.uid);
  const missedDays = week.days.filter((d) => d === 'missed').length;
  const size = Math.round(22 * Math.min(scale, 1.2));
  const summary =
    week.due === 0
      ? t('familyWeek.nothingDue')
      : t('familyWeek.taken', { taken: week.taken, count: week.due });

  return (
    <View
      accessible
      accessibilityLabel={t('familyWeek.rowLabel', {
        who: week.member.title,
        summary,
        missed:
          missedDays > 0 ? t('familyWeek.missedDays', { count: missedDays }) : t('familyWeek.noMissed'),
      })}
      style={[styles.row, { borderTopColor: lineColor }]}>
      <View style={styles.who}>
        <View style={[styles.swatch, { backgroundColor: person.circle }]} />
        <ThemedText type="defaultBold" numberOfLines={1} style={styles.flex}>
          {week.member.title}
        </ThemedText>
        <ThemedText type="small" themeColor={missedDays > 0 ? 'dangerText' : 'textSecondary'}>
          {summary}
        </ThemedText>
      </View>
      <View style={styles.days}>
        {week.days.map((status, i) => (
          <View key={i} style={styles.day}>
            {status === 'none' ? (
              <View style={[styles.none, { width: size * 0.45, height: size * 0.45, backgroundColor: lineColor }]} />
            ) : (
              <StatusBadge status={status === 'done' ? 'taken' : 'missed'} variant="mark" size={size} />
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.gutter,
    gap: Spacing.two,
  },
  heading: {
    gap: Spacing.half,
  },
  days: {
    flexDirection: 'row',
  },
  day: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 26,
  },
  row: {
    gap: Spacing.two,
    paddingTop: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  swatch: {
    width: 12,
    height: 12,
    borderRadius: Radius.pill,
  },
  letter: {
    minWidth: 28,
    minHeight: 28,
    paddingHorizontal: Spacing.one,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  none: {
    borderRadius: Radius.pill,
  },
  flex: {
    flex: 1,
  },
});
