import { StyleSheet, View } from 'react-native';

import { useFontScale, useTheme } from '@/hooks/use-theme';

import { ThemedText } from './themed-text';

type ProgressRingProps = {
  value: number;
  total: number;
  /** Word under the count, e.g. "taken". */
  caption: string;
  size?: number;
  stroke?: number;
};

/**
 * "2/4 taken" in a ring that fills clockwise. Drawn with two clipped half discs (no SVG):
 * each half turns into view as the count grows, and an inner disc makes it a ring.
 */
export function ProgressRing({ value, total, caption, size = 76, stroke = 7 }: ProgressRingProps) {
  const theme = useTheme();
  const scale = useFontScale();
  const ring = size * Math.min(scale, 1.15);
  const half = ring / 2;
  const progress = total === 0 ? 0 : Math.min(1, value / total);
  const rightTurn = Math.min(progress, 0.5) * 360;
  const leftTurn = Math.max(0, progress - 0.5) * 360;
  const disc = { width: ring, height: ring, borderRadius: half };

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${value} of ${total} ${caption}`}
      style={[disc, { backgroundColor: theme.ringTrack }]}>
      {/* Right half: a left half disc that turns clockwise into view. */}
      <View style={[styles.clip, { left: half, width: half, height: ring }]}>
        <View style={[disc, styles.turner, { left: -half, transform: [{ rotate: `${rightTurn}deg` }] }]}>
          <View
            style={[
              styles.halfDisc,
              { width: half, height: ring, borderTopLeftRadius: half, borderBottomLeftRadius: half },
              { backgroundColor: progress > 0 ? theme.ringFill : theme.ringTrack },
            ]}
          />
        </View>
      </View>
      {/* Left half: a right half disc, for the second half of the count. */}
      <View style={[styles.clip, { left: 0, width: half, height: ring }]}>
        <View style={[disc, styles.turner, { left: 0, transform: [{ rotate: `${leftTurn}deg` }] }]}>
          <View
            style={[
              styles.halfDisc,
              {
                left: half,
                width: half,
                height: ring,
                borderTopRightRadius: half,
                borderBottomRightRadius: half,
              },
              { backgroundColor: progress > 0.5 ? theme.ringFill : theme.ringTrack },
            ]}
          />
        </View>
      </View>
      <View
        style={[
          styles.inner,
          {
            top: stroke,
            left: stroke,
            width: ring - 2 * stroke,
            height: ring - 2 * stroke,
            borderRadius: half - stroke,
            backgroundColor: theme.ringInner,
          },
        ]}>
        <ThemedText type="item" themeColor="onHeader" style={styles.count}>
          {value}/{total}
        </ThemedText>
        <ThemedText type="tabLabel" themeColor="onHeaderMuted">
          {caption}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    position: 'absolute',
    top: 0,
    overflow: 'hidden',
  },
  turner: {
    position: 'absolute',
    top: 0,
  },
  halfDisc: {
    position: 'absolute',
    top: 0,
  },
  inner: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    fontWeight: '800',
  },
});
