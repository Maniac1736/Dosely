import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { PersonColors } from '@/constants/theme';
import type { TimeOfDay } from '@/data/format';
import type { PartOfDay } from '@/data/time-of-day';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useResolvedScheme, useTheme } from '@/hooks/use-theme';

/**
 * Small drawings made of plain shapes, coloured from the theme: the sky in the corner of
 * a header (sun or moon, by the time of day), the marigold sun, the all-done medallion,
 * the morning / afternoon / night icons and a capsule for medicine rows. All are
 * decoration: screen readers skip them.
 */

/** The marigold sun with two soft glows, peeking into the corner of a header. */
export function SunGlow({ size, style }: { size: number; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const r = size / 2;

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Circle cx={r} cy={r} r={r} fill={theme.glowOuter} />
        <Circle cx={r} cy={r} r={r * 0.72} fill={theme.glowInner} />
        <Circle cx={r} cy={r} r={r * 0.44} fill={theme.sun} />
      </Svg>
    </View>
  );
}

const FADE_MS = 600;

/**
 * The header's corner art for the part of the day: the morning sun, a smaller, brighter
 * sun higher up in the afternoon, a low peach sunset sun in the evening, and a lavender
 * crescent moon with stars at night. A change cross-fades over 600 ms, or swaps at once
 * when Reduce Motion is on.
 */
export function TimeOfDayArt({
  part,
  size,
  style,
}: {
  part: PartOfDay;
  size: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReduceMotion();
  const [shown, setShown] = useState(part);
  // The look fading out while `shown` fades in.
  const [leaving, setLeaving] = useState<PartOfDay | null>(null);
  const [fadeIn] = useState(() => new Animated.Value(1));
  const [fadeOut] = useState(() => fadeIn.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }));

  if (part !== shown) {
    setLeaving(reduceMotion ? null : shown);
    setShown(part);
  }

  useEffect(() => {
    if (!leaving) {
      fadeIn.setValue(1);
      return;
    }
    fadeIn.setValue(0);
    const animation = Animated.timing(fadeIn, {
      toValue: 1,
      duration: FADE_MS,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start(({ finished }) => {
      if (finished) setLeaving(null);
    });
    return () => animation.stop();
  }, [leaving, fadeIn]);

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[{ width: size, height: size }, style]}>
      {leaving ? (
        <Animated.View key={`leaving-${leaving}`} style={[StyleSheet.absoluteFill, { opacity: fadeOut }]}>
          <SkyLook part={leaving} size={size} />
        </Animated.View>
      ) : null}
      <Animated.View key="shown" style={[StyleSheet.absoluteFill, { opacity: leaving ? fadeIn : 1 }]}>
        <SkyLook part={shown} size={size} />
      </Animated.View>
    </View>
  );
}

/** One part of the day's drawing, in a `size` square centred where the morning sun is. */
function SkyLook({ part, size }: { part: PartOfDay; size: number }) {
  const theme = useTheme();
  const r = size / 2;

  if (part === 'Morning') {
    return (
      <Svg width={size} height={size}>
        <Circle cx={r} cy={r} r={r} fill={theme.glowOuter} />
        <Circle cx={r} cy={r} r={r * 0.72} fill={theme.glowInner} />
        <Circle cx={r} cy={r} r={r * 0.44} fill={theme.sun} />
      </Svg>
    );
  }

  if (part === 'Afternoon') {
    // Higher in the sky and smaller, with one bright glow.
    const cy = r * 0.8;
    return (
      <Svg width={size} height={size}>
        <Circle cx={r} cy={cy} r={r * 0.62} fill={theme.afternoonGlow} />
        <Circle cx={r} cy={cy} r={r * 0.34} fill={theme.sun} />
      </Svg>
    );
  }

  if (part === 'Evening') {
    // Sinking: lower down, peach, with warm glows.
    const cy = r * 1.12;
    return (
      <Svg width={size} height={size}>
        <Circle cx={r} cy={cy} r={r * 0.88} fill={theme.eveningGlowOuter} />
        <Circle cx={r} cy={cy} r={r * 0.64} fill={theme.eveningGlowInner} />
        <Circle cx={r} cy={cy} r={r * 0.4} fill={theme.eveningSun} />
      </Svg>
    );
  }

  // Night: a crescent opening to the upper right (the same shape as the Night tile icon),
  // in a box half the size, over a faint lavender glow, with four small stars.
  const m = size * 0.5;
  const x = size * 0.175;
  const y = size * 0.345;
  const at = (u: number, v: number) => `${x + u * m} ${y + v * m}`;
  const moon = `M${at(0.62, 0.12)} A${0.36 * m} ${0.36 * m} 0 1 0 ${at(0.88, 0.62)} A${0.28 * m} ${0.28 * m} 0 1 1 ${at(0.62, 0.12)}Z`;
  return (
    <Svg width={size} height={size}>
      <Circle cx={r} cy={r} r={r} fill={theme.nightGlow} />
      <Path
        d={moon}
        fill={theme.moon}
        stroke={theme.moonOutline}
        strokeWidth={Math.max(1.5, size * 0.012)}
        strokeLinejoin="round"
      />
      <Path d={sparkle(size * 0.58, size * 0.49, size * 0.026)} fill={theme.star} />
      <Path d={sparkle(size * 0.16, size * 0.52, size * 0.03)} fill={theme.star} />
      <Path d={sparkle(size * 0.22, size * 0.86, size * 0.02)} fill={theme.star} />
      <Path d={sparkle(size * 0.62, size * 0.85, size * 0.022)} fill={theme.star} />
    </Svg>
  );
}

/** A four-pointed sparkle centred on (x, y). */
function sparkle(x: number, y: number, s: number): string {
  const k = s * 0.22;
  return `M${x} ${y - s} Q${x + k} ${y - k} ${x + s} ${y} Q${x + k} ${y + k} ${x} ${y + s} Q${x - k} ${y + k} ${x - s} ${y} Q${x - k} ${y - k} ${x} ${y - s}Z`;
}

/**
 * The all-done medallion: a marigold disc with an ink tick inside two glows, with a few
 * sparkles and confetti dots in the family's colours.
 */
export function DoneMedallion({ size = 200 }: { size?: number }) {
  const theme = useTheme();
  const people = PersonColors[useResolvedScheme()];
  const c = size / 2;
  const tick = size * 0.1;

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={size * 0.4} fill={theme.glowOuter} />
        <Circle cx={c} cy={c} r={size * 0.31} fill={theme.glowInner} />
        <Circle cx={c} cy={c} r={size * 0.21} fill={theme.sun} />
        <Path
          d={`M${c - tick} ${c + tick * 0.05} L${c - tick * 0.25} ${c + tick * 0.8} L${c + tick * 1.1} ${c - tick * 0.65}`}
          stroke={theme.onPrimary}
          strokeWidth={size * 0.035}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <Path d={sparkle(size * 0.83, size * 0.16, size * 0.06)} fill={theme.sun} />
        <Path d={sparkle(size * 0.12, size * 0.9, size * 0.045)} fill={theme.text} />
        <Circle cx={size * 0.88} cy={size * 0.27} r={size * 0.03} fill={people[2].circle} />
        <Circle cx={size * 0.12} cy={size * 0.2} r={size * 0.022} fill={people[1].circle} />
        <Circle cx={size * 0.06} cy={size * 0.62} r={size * 0.03} fill={people[0].circle} />
        <Circle cx={size * 0.92} cy={size * 0.72} r={size * 0.02} fill={people[0].circle} />
      </Svg>
    </View>
  );
}

/**
 * A prescription sheet in the sun with a capsule and a small camera on it: "take a photo
 * or type it in". Drawn on a 200 × 200 grid and scaled to `size`.
 */
export function PrescriptionArt({ size = 180 }: { size?: number }) {
  const theme = useTheme();
  const ink = theme.text;
  const line = { strokeWidth: 4, strokeLinecap: 'round' as const };

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Circle cx={100} cy={102} r={92} fill={theme.glowOuter} />
        <Circle cx={100} cy={102} r={68} fill={theme.glowInner} />

        {/* The prescription, tilted a little. */}
        <G transform="rotate(-6 96 100)">
          <Rect x={52} y={38} width={88} height={116} rx={10} fill={theme.surface} stroke={ink} strokeWidth={3} />
          <Circle cx={71} cy={61} r={9} fill={theme.sun} />
          <Line x1={71} y1={56} x2={71} y2={66} stroke={ink} {...line} strokeWidth={3} />
          <Line x1={66} y1={61} x2={76} y2={61} stroke={ink} {...line} strokeWidth={3} />
          <Line x1={88} y1={57} x2={124} y2={57} stroke={theme.textFaint} {...line} />
          <Line x1={88} y1={67} x2={112} y2={67} stroke={theme.textFaint} {...line} />
          <Line x1={66} y1={92} x2={126} y2={92} stroke={theme.borderStrong} {...line} />
          <Line x1={66} y1={106} x2={118} y2={106} stroke={theme.borderStrong} {...line} />
          <Line x1={66} y1={120} x2={104} y2={120} stroke={theme.borderStrong} {...line} />
        </G>

        {/* A capsule over the bottom corner. */}
        <G transform="rotate(-35 150 139)">
          <Rect x={128} y={128} width={44} height={22} rx={11} fill={theme.surface} />
          <Path d="M150 128 H139 A11 11 0 0 0 139 150 H150 Z" fill={theme.primary} />
          <Rect x={128} y={128} width={44} height={22} rx={11} fill="none" stroke={ink} strokeWidth={3} />
        </G>

        {/* A small camera at the top corner. */}
        <Rect x={141} y={33} width={14} height={9} rx={3} fill={ink} />
        <Rect x={130} y={39} width={46} height={34} rx={8} fill={theme.surface} stroke={ink} strokeWidth={3} />
        <Circle cx={153} cy={56} r={10} fill={theme.sun} stroke={ink} strokeWidth={3} />
        <Circle cx={153} cy={56} r={3.5} fill={theme.surface} />

        <Path d={sparkle(36, 54, 8)} fill={theme.sun} />
        <Path d={sparkle(44, 160, 5)} fill={ink} />
      </Svg>
    </View>
  );
}

/** Morning (the sun rising), Afternoon (the sun) or Night (the moon), drawn in `color`. */
export function PeriodIcon({
  period,
  size = 28,
  color,
}: {
  period: TimeOfDay;
  size?: number;
  color: string;
}) {
  const s = size;
  const stroke = Math.max(1.6, s * 0.075);
  const rays = (cx: number, cy: number, inner: number, outer: number, angles: number[]) =>
    angles.map((deg) => {
      const a = (deg * Math.PI) / 180;
      return (
        <Line
          key={deg}
          x1={cx + inner * Math.cos(a)}
          y1={cy + inner * Math.sin(a)}
          x2={cx + outer * Math.cos(a)}
          y2={cy + outer * Math.sin(a)}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
        />
      );
    });

  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={s} height={s}>
        {period === 'Morning' ? (
          <G>
            <Path
              d={`M${s * 0.26} ${s * 0.7} A${s * 0.24} ${s * 0.24} 0 0 1 ${s * 0.74} ${s * 0.7}Z`}
              fill={color}
            />
            {rays(s / 2, s * 0.7, s * 0.33, s * 0.44, [180, 225, 270, 315, 360])}
            <Line
              x1={s * 0.08}
              y1={s * 0.84}
              x2={s * 0.92}
              y2={s * 0.84}
              stroke={color}
              strokeWidth={stroke}
              strokeLinecap="round"
            />
          </G>
        ) : period === 'Afternoon' ? (
          <G>
            <Circle cx={s / 2} cy={s / 2} r={s * 0.2} fill={color} />
            {rays(s / 2, s / 2, s * 0.31, s * 0.44, [0, 45, 90, 135, 180, 225, 270, 315])}
          </G>
        ) : (
          <Path
            d={`M${s * 0.62} ${s * 0.12} A${s * 0.36} ${s * 0.36} 0 1 0 ${s * 0.88} ${s * 0.62} A${s * 0.28} ${s * 0.28} 0 1 1 ${s * 0.62} ${s * 0.12}Z`}
            fill={color}
          />
        )}
      </Svg>
    </View>
  );
}

/** A tilted two-tone capsule: one half `color`, the other `light`, outlined in `outline`. */
export function Capsule({
  size = 22,
  color,
  light,
  outline,
}: {
  size?: number;
  color: string;
  light: string;
  outline: string;
}) {
  const w = size * 0.42;
  const h = size;
  const sw = Math.max(1.2, size * 0.07);

  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <G transform={`rotate(45 ${size / 2} ${size / 2})`}>
          <Rect
            x={(size - w) / 2}
            y={sw / 2}
            width={w}
            height={h - sw}
            rx={w / 2}
            fill={light}
          />
          <Path
            d={`M${(size - w) / 2} ${h / 2} V${sw / 2 + w / 2} A${w / 2} ${w / 2} 0 0 1 ${(size + w) / 2} ${sw / 2 + w / 2} V${h / 2}Z`}
            fill={color}
          />
          <Rect
            x={(size - w) / 2}
            y={sw / 2}
            width={w}
            height={h - sw}
            rx={w / 2}
            fill="none"
            stroke={outline}
            strokeWidth={sw}
          />
        </G>
      </Svg>
    </View>
  );
}

/**
 * A ring that fills clockwise from the top: `fraction` of it in `color` over a `track`,
 * e.g. how many of a member's doses are taken, around their avatar.
 */
export function RingArc({
  size,
  stroke,
  fraction,
  color,
  track,
}: {
  size: number;
  stroke: number;
  fraction: number;
  color: string;
  track: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const filled = Math.max(0, Math.min(1, fraction)) * c;

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ position: 'absolute', width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {filled > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            strokeDasharray={`${filled} ${c}`}
            strokeLinecap="round"
            fill="none"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
    </View>
  );
}
