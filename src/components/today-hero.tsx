import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import type { PartOfDay } from '@/data/time-of-day';
import { useTheme } from '@/hooks/use-theme';

import { TimeOfDayArt } from './illustrations';
import { ThemedText } from './themed-text';
import type { TimelineStatus } from './timeline-item';

const SKY: Record<PartOfDay, [ThemeColor, ThemeColor]> = {
  Morning: ['skyMorningTop', 'skyMorningBottom'],
  Afternoon: ['skyAfternoonTop', 'skyAfternoonBottom'],
  Evening: ['skyEveningTop', 'skyEveningBottom'],
  Night: ['skyNightTop', 'skyNightBottom'],
};

const SEGMENT: Record<TimelineStatus, ThemeColor> = {
  taken: 'successText',
  missed: 'danger',
  skipped: 'textFaint',
  due: 'skyTrack',
  upcoming: 'skyTrack',
};

const ART = 230;
const RING = 76;
const STROKE = 9;

/**
 * Today's header: a card painted with the sky for the time of day (pale marigold in the
 * morning, blue in the afternoon, peach in the evening, lavender at night), the sun or
 * moon rising out of its lower right corner. It greets you by name, gives the date, and
 * shows the day as a ring with one piece per dose (green taken, red missed, grey skipped,
 * empty still to come) next to "1 of 2 taken today". `action` sits at the top right.
 */
export function TodayHero({
  part,
  kicker,
  title,
  date,
  statuses,
  action,
}: {
  part: PartOfDay;
  kicker?: string;
  title: string;
  date: string;
  /** One per dose today, in time order. Left out (or empty), there is no ring. */
  statuses?: TimelineStatus[];
  action?: React.ReactNode;
}) {
  const theme = useTheme();

  return (
    <SkyCard part={part}>
      <View style={styles.top}>
        <View style={styles.greeting}>
          {kicker ? <ThemedText style={{ color: theme.skyMuted }}>{kicker}</ThemedText> : null}
          <ThemedText type="display" accessibilityRole="header">
            {title}
          </ThemedText>
          <ThemedText type="smallBold" style={{ color: theme.skyMuted }}>
            {date}
          </ThemedText>
        </View>
        {action}
      </View>

      {statuses && statuses.length > 0 ? <DayRing statuses={statuses} /> : null}
    </SkyCard>
  );
}

/**
 * A big rounded card painted with the sky for a part of the day, top to bottom, with the
 * sun or moon rising out of its lower right corner (`art`). Text on it uses `text` and
 * `skyMuted`. Today's header, and your card on Profile (always the morning sky).
 */
export function SkyCard({
  part,
  art = true,
  style,
  children,
}: {
  part: PartOfDay;
  art?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  const [top, bottom] = SKY[part];
  const id = `sky-${part}`;
  // The sky is drawn at the card's measured size (percentages don't fill reliably).
  const [box, setBox] = useState({ width: 0, height: 0 });

  return (
    <View
      style={[styles.card, { backgroundColor: theme[bottom] }, style]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width !== box.width || height !== box.height) setBox({ width, height });
      }}>
      <Svg style={StyleSheet.absoluteFill} width={box.width} height={box.height}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
            <Stop offset="0" stopColor={theme[top]} />
            <Stop offset="1" stopColor={theme[bottom]} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={box.width} height={box.height} fill={`url(#${id})`} />
      </Svg>
      {art ? (
        <TimeOfDayArt
          part={part}
          size={ART}
          style={[styles.art, part === 'Night' && styles.moon]}
          onSky
        />
      ) : null}
      {children}
    </View>
  );
}

/** The day as a ring of doses, with the count inside and in words beside it. */
function DayRing({ statuses }: { statuses: TimelineStatus[] }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const total = statuses.length;
  const taken = statuses.filter((s) => s === 'taken').length;
  const missed = statuses.filter((s) => s === 'missed').length;
  const words = t('memberDay.taken', { taken, total });

  const r = (RING - STROKE) / 2;
  const c = 2 * Math.PI * r;
  const share = c / total;
  // Round caps reach half a stroke past each end, so the gap leaves room for both.
  const gap = total > 1 ? STROKE + 5 : 0;
  const piece = Math.max(share - gap, 0.5);

  return (
    <View
      style={styles.ringRow}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={missed > 0 ? t('dayProgress.withMissed', { words, count: missed }) : words}
      accessibilityValue={{ min: 0, max: total, now: taken }}>
      <View style={styles.ring}>
        <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
          {statuses.map((status, i) => (
            <Circle
              key={i}
              cx={RING / 2}
              cy={RING / 2}
              r={r}
              fill="none"
              stroke={theme[SEGMENT[status]]}
              strokeWidth={STROKE}
              strokeLinecap={total > 1 ? 'round' : 'butt'}
              strokeDasharray={`${piece} ${c - piece}`}
              strokeDashoffset={-(i * share + gap / 2)}
              rotation={-90}
              origin={`${RING / 2}, ${RING / 2}`}
            />
          ))}
        </Svg>
        <ThemedText type="cardName" style={styles.count}>
          {taken}
        </ThemedText>
      </View>
      <ThemedText type="defaultBold" style={styles.words}>
        {words}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card + 8,
    overflow: 'hidden',
    padding: Spacing.gutter,
    paddingBottom: Spacing.four,
    gap: Spacing.four,
  },
  art: {
    position: 'absolute',
    right: -ART * 0.32,
    bottom: -ART * 0.36,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.twoHalf,
  },
  greeting: {
    flex: 1,
    gap: Spacing.half,
  },
  // The moon sits lower in its drawing than the sun: lift it so it is seen whole.
  moon: {
    bottom: -ART * 0.2,
  },
  ringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    // Keep the words off the sun or moon.
    paddingRight: ART * 0.45,
  },
  ring: {
    width: RING,
    height: RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    textAlign: 'center',
  },
  words: {
    flexShrink: 1,
  },
});
