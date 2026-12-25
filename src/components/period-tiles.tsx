import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { periodName, TIMES_OF_DAY, timeOfDay, type TimeOfDay } from '@/data/format';
import type { Dose } from '@/data/types';
import type { TFunction } from '@/i18n';
import { useFontScale, useTheme } from '@/hooks/use-theme';

import { PeriodIcon } from './illustrations';
import { StatusBadge } from './status-badge';
import { ThemedText } from './themed-text';
import { timelineStatus } from './timeline-item';

/** How a tile looks: by the status of its own doses. */
type TileState =
  | { kind: 'none' }
  | { kind: 'missed'; missed: number }
  | { kind: 'taken' }
  | { kind: 'done' }
  | { kind: 'count'; count: number }
  | { kind: 'left'; left: number };

/**
 * A part of the day's doses as one state: missed if any is past its time and grace
 * period, taken if every one is taken, done if every one is taken or skipped, none if
 * there are none, how many are left once some are settled, else how many there are.
 */
export function tileState(doses: Dose[], now: number, graceMinutes: number): TileState {
  if (doses.length === 0) return { kind: 'none' };
  const statuses = doses.map((d) => timelineStatus(d, now, graceMinutes));
  const missed = statuses.filter((s) => s === 'missed').length;
  if (missed > 0) return { kind: 'missed', missed };
  if (statuses.every((s) => s === 'taken')) return { kind: 'taken' };
  if (statuses.every((s) => s === 'taken' || s === 'skipped')) return { kind: 'done' };
  // Once some are taken or skipped, say how many are still to take.
  const left = statuses.filter((s) => s !== 'taken' && s !== 'skipped').length;
  if (left < doses.length) return { kind: 'left', left };
  return { kind: 'count', count: doses.length };
}

const FILL: Record<TileState['kind'], ThemeColor> = {
  none: 'backgroundElement',
  missed: 'dangerSoft',
  taken: 'successSoft',
  done: 'backgroundElement',
  count: 'backgroundElement',
  left: 'backgroundElement',
};

function stateLabel(t: TFunction, state: TileState): string {
  switch (state.kind) {
    case 'none':
      return t('dabba.none');
    case 'missed':
      return t('periodTiles.missed', { count: state.missed });
    case 'taken':
      return t('memberTile.allTaken');
    case 'done':
      return t('periodTiles.allDone');
    case 'count':
      return t('periodTiles.doses', { count: state.count });
    case 'left':
      return t('periodTiles.left', { count: state.left });
  }
}

type PeriodTilesProps = {
  /** The day's doses at set times (any-time doses are not in a compartment). */
  doses: Dose[];
  now: number;
  graceMinutes: number;
  /** The tile whose doses are listed below, filled marigold. */
  selected: TimeOfDay;
  onSelect: (period: TimeOfDay) => void;
};

/**
 * Today as three tiles, Morning / Afternoon / Night, like the compartments of a medicine
 * box. Each is coloured by its own doses: green ✓ "All taken", red ! "1 missed", grey –
 * "All done" when the rest were skipped, grey "2 doses" while none is settled and
 * "1 to take" once some are, and "None" in muted text with a grey icon (not
 * tappable) when it is empty: like a disabled button, not faded, so it can still be read.
 * Tapping a tile shows that part of the day's doses; the chosen one is filled marigold
 * with ink text (its ✓ or ! mark still says how it is going).
 */
export function PeriodTiles({ doses, now, graceMinutes, selected, onSelect }: PeriodTilesProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const scale = useFontScale();

  return (
    <View style={styles.row} accessibilityRole="tablist">
      {TIMES_OF_DAY.map((period) => {
        const state = tileState(
          doses.filter((d) => timeOfDay(d.scheduledAt) === period),
          now,
          graceMinutes
        );
        const isSelected = period === selected;
        const empty = state.kind === 'none';
        const label = stateLabel(t, state);
        const name = periodName(t, period);

        return (
          <Pressable
            key={period}
            accessibilityRole="tab"
            accessibilityLabel={t('periodTiles.label', { period: name, state: label })}
            accessibilityHint={empty ? undefined : t(`periodTiles.hint.${period}`)}
            accessibilityState={{ selected: isSelected, disabled: empty }}
            disabled={empty}
            onPress={() => onSelect(period)}
            style={({ pressed }) => [
              styles.tile,
              { backgroundColor: isSelected ? theme.primary : theme[FILL[state.kind]] },
              pressed && styles.pressed,
            ]}>
            {state.kind === 'missed' || state.kind === 'taken' || state.kind === 'done' ? (
              <View style={styles.mark}>
                <StatusBadge
                  status={state.kind === 'done' ? 'skipped' : state.kind}
                  variant="mark"
                  size={20}
                />
              </View>
            ) : null}
            <PeriodIcon
              period={period}
              size={30 * Math.min(scale, 1.15)}
              color={
                isSelected
                  ? theme.onPrimary
                  : empty
                    ? theme.textFaint
                    : period === 'Night'
                      ? theme.night
                      : theme.sun
              }
            />
            <ThemedText
              type={isSelected ? 'defaultBold' : 'default'}
              themeColor={isSelected ? 'onPrimary' : empty ? 'textSecondary' : 'text'}
              // One line, shrunk to fit if needed, so a long name never breaks mid-word.
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={styles.center}>
              {name}
            </ThemedText>
            <ThemedText
              type={isSelected ? 'smallBold' : 'small'}
              themeColor={
                isSelected
                  ? 'onPrimary'
                  : state.kind === 'missed'
                    ? 'dangerText'
                    : state.kind === 'taken'
                      ? 'successText'
                      : 'textSecondary'
              }
              numberOfLines={2}
              adjustsFontSizeToFit
              style={styles.center}>
              {label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.twoHalf,
  },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.one,
    borderRadius: Radius.card,
  },
  pressed: {
    opacity: 0.7,
  },
  mark: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
  },
});
