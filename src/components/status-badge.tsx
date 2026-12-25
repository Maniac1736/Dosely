import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { FontFamilies, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useControlFill } from '@/hooks/use-surface';
import { useFontScale, useTheme } from '@/hooks/use-theme';
import type { TFunction } from '@/i18n';

import { ThemedText } from './themed-text';

/**
 * taken ✓ green, missed ! red, and – grey for everything else (due now, skipped, pending).
 * Due now is still pending, so it stays grey like the rest: only its words say "Due now".
 */
export type BadgeStatus = 'taken' | 'missed' | 'due' | 'skipped' | 'pending';

export const STATUS_UI: Record<
  BadgeStatus,
  {
    /** Fill of a mark: the darker text shade, so the white symbol passes WCAG AA. */
    color: ThemeColor;
    /** The symbol on that fill. */
    onColor: ThemeColor;
    /** Rings, dots and progress segments in this status. */
    accent: ThemeColor;
    /** The soft fill of a pill. */
    soft: ThemeColor;
    /** The status as text. */
    textColor: ThemeColor;
    symbol: string;
  }
> = {
  taken: {
    color: 'successText',
    onColor: 'onStatus',
    accent: 'success',
    soft: 'successSoft',
    textColor: 'successText',
    symbol: '✓',
  },
  missed: {
    color: 'dangerText',
    onColor: 'onStatus',
    accent: 'danger',
    soft: 'dangerSoft',
    textColor: 'dangerText',
    symbol: '!',
  },
  due: {
    color: 'neutral',
    onColor: 'onStatus',
    accent: 'neutral',
    soft: 'neutralSoft',
    // As text, the secondary grey: the neutral grey misses AA on the dark pill.
    textColor: 'textSecondary',
    symbol: '–',
  },
  skipped: {
    color: 'neutral',
    onColor: 'onStatus',
    accent: 'neutral',
    soft: 'neutralSoft',
    textColor: 'textSecondary',
    symbol: '–',
  },
  pending: {
    color: 'neutral',
    onColor: 'onStatus',
    accent: 'neutral',
    soft: 'neutralSoft',
    textColor: 'textSecondary',
    symbol: '–',
  },
};

/**
 * Still to take (due or pending): a mark is an empty ring, like a box not ticked yet, so it
 * never looks like the filled grey – of a skipped dose.
 */
const OPEN: Partial<Record<BadgeStatus, true>> = { due: true, pending: true };

/** A filled circle with the status symbol, or an empty ring for a dose still to take. */
function Mark({ status, size, fontRatio }: { status: BadgeStatus; size: number; fontRatio: number }) {
  const theme = useTheme();
  const ui = STATUS_UI[status];
  if (OPEN[status]) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: Math.max(2, Math.round(size * 0.1)),
          borderColor: theme[ui.color],
        }}
      />
    );
  }
  return (
    <View
      style={[
        styles.mark,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: theme[ui.color] },
      ]}>
      <Text
        style={[
          styles.symbol,
          { color: theme[ui.onColor], fontSize: size * fontRatio, lineHeight: size * (fontRatio + 0.2) },
        ]}>
        {ui.symbol}
      </Text>
    </View>
  );
}

/** "Taken", "Missed", "Due now", "Skipped" or "Pending". */
export function statusLabel(t: TFunction, status: BadgeStatus): string {
  return t(`status.${status}`);
}

type StatusBadgeProps = {
  status: BadgeStatus;
  /**
   * mark: a filled circle with the symbol. pill: a soft chip with symbol and words, e.g.
   * "! Missed at 9:00 AM" on the card that needs you. inline: mark and words.
   */
  variant?: 'mark' | 'pill' | 'inline';
  /** Words in place of the default, e.g. "Tonight" or "Skipped: forgot". */
  label?: string;
  /** Diameter of a mark. */
  size?: number;
  accessibilityLabel?: string;
};

/** A status shown with its symbol as well as its colour, never colour alone. */
export function StatusBadge({
  status,
  variant = 'inline',
  label,
  size = 24,
  accessibilityLabel,
}: StatusBadgeProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const scale = useFontScale();
  const ui = STATUS_UI[status];
  // Neutral chips turn white on a soft tile, where the grey would vanish.
  const neutralFill = useControlFill('neutralSoft');
  const pillFill = ui.soft === 'neutralSoft' ? neutralFill : ui.soft;
  const words = label ?? statusLabel(t, status);

  if (variant === 'mark') {
    return (
      <View accessible accessibilityLabel={accessibilityLabel ?? words}>
        <Mark status={status} size={size} fontRatio={0.6} />
      </View>
    );
  }

  if (variant === 'pill') {
    return (
      <View
        accessible
        accessibilityLabel={accessibilityLabel ?? words}
        style={[styles.pill, { backgroundColor: theme[pillFill] }]}>
        <ThemedText type="smallBold" themeColor={ui.textColor}>
          {ui.symbol} {words}
        </ThemedText>
      </View>
    );
  }

  const mark = 16 * scale;
  return (
    <View accessible accessibilityLabel={accessibilityLabel ?? words} style={styles.inline}>
      <Mark status={status} size={mark} fontRatio={0.66} />
      <ThemedText type="smallBold" themeColor={ui.textColor} style={styles.shrink}>
        {words}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbol: {
    fontFamily: FontFamilies.black,
    fontWeight: 'normal',
    textAlign: 'center',
  },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.twoHalf,
    paddingVertical: Spacing.one,
    borderRadius: Radius.chip,
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexShrink: 1,
  },
  shrink: {
    flexShrink: 1,
  },
});
