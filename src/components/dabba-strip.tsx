import { StyleSheet, useWindowDimensions, View } from 'react-native';

import {
  MaxContentWidth,
  MinTapTarget,
  Radius,
  Spacing,
  StatusEdge,
  type ThemeColor,
} from '@/constants/theme';
import {
  COMPARTMENT_SYMBOL,
  dabbaCompartments,
  type Compartment,
  type CompartmentState,
} from '@/data/dabba';
import type { TimeOfDay } from '@/data/format';
import type { Dose } from '@/data/types';
import { useFontScale, useShadows, useTheme } from '@/hooks/use-theme';

import { Icon, type IconName } from './icon';
import { ThemedText } from './themed-text';

/** Edge, fill and text colour of a compartment. Pending and empty ones are plain wells. */
const STATE_COLORS: Record<
  CompartmentState,
  { edge: ThemeColor | null; fill: ThemeColor; text: ThemeColor }
> = {
  missed: { edge: 'danger', fill: 'dangerSoft', text: 'dangerText' },
  taken: { edge: 'success', fill: 'successSoft', text: 'successText' },
  skipped: { edge: 'neutral', fill: 'neutralSoft', text: 'text' },
  pending: { edge: null, fill: 'background', text: 'text' },
  empty: { edge: null, fill: 'background', text: 'textSecondary' },
};

const SECTION_ICONS: Record<TimeOfDay, IconName> = {
  Morning: 'morning',
  Afternoon: 'afternoon',
  Night: 'night',
};

const SPOKEN: Record<CompartmentState, (c: Compartment) => string> = {
  missed: () => 'missed',
  taken: () => 'done',
  skipped: () => 'skipped',
  pending: (c) => `next at ${c.word}`,
  empty: () => 'nothing',
};

type DabbaStripProps = {
  doses: Dose[];
  now: number;
  graceMinutes: number;
  /** Written on the haldi lid, e.g. the date. */
  lid?: string;
};

/**
 * The family medicine box for one person's day: a haldi lid and three compartments,
 * Morning / Afternoon / Night, each showing ✓, ! or – with a word. When the text is
 * large or the phone is narrow, the compartments stack as full-width rows.
 */
export function DabbaStrip({ doses, now, graceMinutes, lid }: DabbaStripProps) {
  const theme = useTheme();
  const shadows = useShadows();
  const scale = useFontScale();
  const { width } = useWindowDimensions();
  const compartments = dabbaCompartments(doses, now, graceMinutes);

  // Room inside one compartment when three sit side by side (screen padding, box
  // padding, two gaps, then the edge and the compartment's own padding).
  const inner = (Math.min(width, MaxContentWidth) - 2 * Spacing.three - 2 * Spacing.two - 2 * Spacing.two) / 3;
  const stacked = scale > 1.15 || inner - StatusEdge - 2 * Spacing.two < 84 * scale;

  const spoken = compartments.map((c) => `${c.section}: ${SPOKEN[c.state](c)}`).join('. ');

  return (
    <View
      accessible
      accessibilityLabel={`${lid ? `${lid}. ` : ''}${spoken}.`}
      style={[
        styles.box,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border, boxShadow: shadows.object },
      ]}>
      <View style={[styles.lid, { backgroundColor: theme.haldi }]}>
        {lid ? (
          <ThemedText type="smallBold" themeColor="onHaldi" numberOfLines={1}>
            {lid}
          </ThemedText>
        ) : null}
        <View style={[styles.clasp, { backgroundColor: theme.onHaldi }]} />
      </View>
      <View style={[styles.compartments, stacked && styles.compartmentsStacked]}>
        {compartments.map((c) =>
          stacked ? (
            <StackedCompartment key={c.section} compartment={c} />
          ) : (
            <SideCompartment key={c.section} compartment={c} />
          )
        )}
      </View>
    </View>
  );
}

function useCompartmentStyle(state: CompartmentState) {
  const theme = useTheme();
  const colors = STATE_COLORS[state];
  return {
    colors,
    style: {
      backgroundColor: theme[colors.fill],
      // Plain wells keep an edge the same colour as their fill, so text lines up.
      borderLeftColor: colors.edge ? theme[colors.edge] : theme[colors.fill],
    },
  };
}

/** Three across: section name, a big symbol, then the word. */
function SideCompartment({ compartment }: { compartment: Compartment }) {
  const { colors, style } = useCompartmentStyle(compartment.state);
  return (
    <View style={[styles.compartment, styles.side, style]}>
      <ThemedText type="small" themeColor={compartment.state === 'empty' ? 'textSecondary' : 'text'}>
        {compartment.section}
      </ThemedText>
      <ThemedText type="answer" themeColor={colors.text}>
        {COMPARTMENT_SYMBOL[compartment.state]}
      </ThemedText>
      <ThemedText type="smallBold" themeColor={colors.text}>
        {compartment.word}
      </ThemedText>
    </View>
  );
}

/** One full-width row: icon and section name on the left, symbol and word on the right. */
function StackedCompartment({ compartment }: { compartment: Compartment }) {
  const theme = useTheme();
  const { colors, style } = useCompartmentStyle(compartment.state);
  return (
    <View style={[styles.compartment, styles.row, style]}>
      <View style={styles.rowName}>
        <Icon name={SECTION_ICONS[compartment.section]} size={24} color={theme.textSecondary} />
        <ThemedText type="defaultBold" style={styles.shrink}>
          {compartment.section}
        </ThemedText>
      </View>
      <ThemedText type="defaultBold" themeColor={colors.text} style={styles.rowStatus}>
        {COMPARTMENT_SYMBOL[compartment.state]} {compartment.word}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: Radius.box,
    borderWidth: 1,
    overflow: 'hidden',
  },
  lid: {
    minHeight: 40,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    justifyContent: 'center',
  },
  clasp: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    width: 44,
    height: 6,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    opacity: 0.22,
  },
  compartments: {
    flexDirection: 'row',
    gap: Spacing.two,
    padding: Spacing.two,
  },
  compartmentsStacked: {
    flexDirection: 'column',
  },
  compartment: {
    borderRadius: Radius.medium,
    borderLeftWidth: StatusEdge,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
  },
  side: {
    flex: 1,
    minHeight: 120,
    justifyContent: 'space-between',
  },
  row: {
    minHeight: MinTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: Spacing.three,
    rowGap: Spacing.half,
    paddingHorizontal: Spacing.three,
  },
  rowName: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexGrow: 1,
    flexShrink: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  rowStatus: {
    flexShrink: 1,
  },
});
