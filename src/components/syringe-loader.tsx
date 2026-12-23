import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line, Path, Rect } from 'react-native-svg';

import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';

/*
 * The drawing, in points (the syringe stands needle-down):
 * thumb pad and rod above, the finger flange at y 110, the glass barrel from y 120 to 240,
 * the hub, then the needle to y 296. The rubber stopper slides up the barrel as it fills.
 */
const W = 96;
const H = 300;
const BARREL = { x: 24, y: 120, width: 48, height: 120 };
const STROKE = 4;
/** The inside of the barrel, where the medicine shows. */
const INSIDE = {
  left: BARREL.x + STROKE / 2,
  top: BARREL.y + STROKE / 2,
  width: BARREL.width - STROKE,
  height: BARREL.height - STROKE,
};
const STOPPER_HEIGHT = 12;
/** Stopper's top edge when empty (resting on the bottom) and when full. */
const STOPPER_EMPTY = INSIDE.top + INSIDE.height - STOPPER_HEIGHT;
const TRAVEL = 98;
/** From the stopper's top edge up to the thumb pad. */
const ROD_LENGTH = 118;
const PAD_HEIGHT = 8;

const FILL_MS = 1600;
const HOLD_MS = 450;
const EMPTY_MS = 550;

/**
 * A syringe drawing up marigold medicine, over and over: the plunger pulls back and the
 * barrel fills, holds for a moment, then empties. While Reduce Motion is on it stays half
 * full. Decoration only: screen readers skip it (the screen around it says "Loading").
 */
export function SyringeLoader() {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const fill = useSharedValue(reduceMotion ? 0.5 : 0);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(fill);
      fill.value = 0.5;
      return;
    }
    fill.value = 0;
    fill.value = withRepeat(
      withSequence(
        withTiming(1, { duration: FILL_MS, easing: Easing.inOut(Easing.cubic) }),
        withDelay(HOLD_MS, withTiming(0, { duration: EMPTY_MS, easing: Easing.in(Easing.quad) }))
      ),
      -1
    );
    return () => cancelAnimation(fill);
  }, [fill, reduceMotion]);

  // The plunger (thumb pad, rod and stopper) moves up as one piece.
  const plunger = useAnimatedStyle(() => ({
    transform: [{ translateY: -TRAVEL * fill.value }],
  }));
  // The medicine is a full-height block slid up from below the barrel's floor, so its top
  // always meets the stopper.
  const medicine = useAnimatedStyle(() => ({
    transform: [{ translateY: INSIDE.height - TRAVEL * fill.value }],
  }));

  const outline = theme.textSecondary;
  const marks = [0, 1, 2, 3, 4, 5].map((i) => BARREL.y + 22 + i * 17);

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={styles.canvas}>
      {/* The medicine, clipped to the inside of the barrel. */}
      <View style={[styles.inside, { backgroundColor: theme.backgroundElement }]}>
        <Animated.View style={[styles.medicine, { backgroundColor: theme.primary }, medicine]}>
          <View style={[styles.shine, { backgroundColor: theme.sun }]} />
        </Animated.View>
      </View>

      {/* Thumb pad, rod and rubber stopper. */}
      <Animated.View style={[StyleSheet.absoluteFill, plunger]}>
        <View
          style={[
            styles.pad,
            { top: STOPPER_EMPTY - ROD_LENGTH - PAD_HEIGHT, backgroundColor: outline },
          ]}
        />
        <View style={[styles.rod, { top: STOPPER_EMPTY - ROD_LENGTH, backgroundColor: outline }]} />
        <View style={[styles.stopper, { backgroundColor: theme.text }]} />
      </Animated.View>

      {/* The glass barrel, its marks, the flange, hub and needle, drawn on top. */}
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Rect
          x={BARREL.x - 24}
          y={BARREL.y - 10}
          width={BARREL.width + 48}
          height={10}
          rx={5}
          fill={outline}
        />
        <Rect
          x={BARREL.x}
          y={BARREL.y}
          width={BARREL.width}
          height={BARREL.height}
          rx={8}
          fill="none"
          stroke={outline}
          strokeWidth={STROKE}
        />
        {marks.map((y, i) => (
          <Line
            key={y}
            x1={BARREL.x + BARREL.width - (i % 2 === 0 ? 16 : 10)}
            x2={BARREL.x + BARREL.width - STROKE / 2}
            y1={y}
            y2={y}
            stroke={outline}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        ))}
        {/* A soft reflection down the left of the glass. */}
        <Rect
          x={BARREL.x + 7}
          y={BARREL.y + 10}
          width={4}
          height={BARREL.height - 20}
          rx={2}
          fill="#FFFFFF"
          opacity={0.45}
        />
        <Path
          d={`M ${W / 2 - 11} ${BARREL.y + BARREL.height} L ${W / 2 + 11} ${BARREL.y + BARREL.height} L ${W / 2 + 6} ${BARREL.y + BARREL.height + 14} L ${W / 2 - 6} ${BARREL.y + BARREL.height + 14} Z`}
          fill={outline}
        />
        <Line
          x1={W / 2}
          x2={W / 2}
          y1={BARREL.y + BARREL.height + 14}
          y2={H - 4}
          stroke={outline}
          strokeWidth={3}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    width: W,
    height: H,
  },
  inside: {
    position: 'absolute',
    left: INSIDE.left,
    top: INSIDE.top,
    width: INSIDE.width,
    height: INSIDE.height,
    borderRadius: 6,
    overflow: 'hidden',
  },
  medicine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: INSIDE.height,
  },
  shine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 5,
    opacity: 0.8,
  },
  pad: {
    position: 'absolute',
    left: W / 2 - 30,
    width: 60,
    height: PAD_HEIGHT,
    borderRadius: 4,
  },
  rod: {
    position: 'absolute',
    left: W / 2 - 5,
    width: 10,
    height: ROD_LENGTH,
  },
  stopper: {
    position: 'absolute',
    left: INSIDE.left,
    width: INSIDE.width,
    top: STOPPER_EMPTY,
    height: STOPPER_HEIGHT,
    borderRadius: 3,
  },
});
