import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';

import { PersonColors, Radius, type ThemeColor } from '@/constants/theme';
import { medicineSeed } from '@/data/medicine-seed';
import type { MedicineForm } from '@/data/types';
import { useFontScale, useResolvedScheme, useTheme } from '@/hooks/use-theme';

type MedicineIconProps = {
  id: string;
  form: MedicineForm;
  size?: number;
  tint?: ThemeColor;
};

/** The circle belongs to the medicine. Only the drawing changes with dose status. */
export function MedicineIcon({ id, form, size = 44, tint = 'primary' }: MedicineIconProps) {
  const theme = useTheme();
  const palette = PersonColors[useResolvedScheme()];
  const backgroundColor = palette[medicineSeed(id) % palette.length].circle;
  const diameter = size * Math.min(useFontScale(), 1.15);
  return (
    <View style={{
      width: diameter,
      height: diameter,
      borderRadius: Radius.pill,
      backgroundColor,
      alignItems: 'center',
      justifyContent: 'center',
    }}>
      <PillIcon
        form={form}
        size={diameter * 0.55}
        color={theme[tint]}
        light={theme.surface}
        outline={theme.text}
      />
    </View>
  );
}

type PillIconProps = {
  form: MedicineForm;
  size?: number;
  /** The main colour, e.g. marigold. */
  color: string;
  /** The second colour: the other half of a capsule, a label, a highlight. */
  light: string;
  /** Outlines. */
  outline: string;
};

/**
 * What a medicine looks like, in the same flat style as the other drawings (soft fills,
 * ink outlines): a scored tablet, a two-tone capsule, a softgel, a bottle, a dropper drop,
 * an inhaler, a tube of cream or a syringe. Decoration: screen readers skip it.
 */
function PillIcon({ form, size = 28, color, light, outline }: PillIconProps) {
  const stroke = { stroke: outline, strokeWidth: 1.6, strokeLinejoin: 'round' as const };

  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {form === 'tablet' ? (
          <G>
            <Circle cx={12} cy={12} r={8} fill={color} {...stroke} />
            <Line x1={7} y1={12} x2={17} y2={12} {...stroke} strokeLinecap="round" />
          </G>
        ) : form === 'capsule' ? (
          <G transform="rotate(45 12 12)">
            <Rect x={8} y={3} width={8} height={18} rx={4} fill={light} />
            <Path d="M8 12 V7 A4 4 0 0 1 16 7 V12 Z" fill={color} />
            <Rect x={8} y={3} width={8} height={18} rx={4} fill="none" {...stroke} />
          </G>
        ) : form === 'softgel' ? (
          <G>
            <Ellipse cx={12} cy={12} rx={9} ry={6} fill={color} {...stroke} />
            <Ellipse cx={9} cy={10} rx={3} ry={1.4} fill={light} />
          </G>
        ) : form === 'liquid' ? (
          <G>
            <Rect x={9.5} y={2.5} width={5} height={3} rx={1} fill={outline} />
            <Path d="M10 5.5 H14 V7.5 L17 10 V20 A1.5 1.5 0 0 1 15.5 21.5 H8.5 A1.5 1.5 0 0 1 7 20 V10 L10 7.5 Z" fill={color} {...stroke} />
            <Rect x={9} y={12.5} width={6} height={5} rx={1} fill={light} />
          </G>
        ) : form === 'drops' ? (
          <G>
            <Path d="M12 3 C12 3 5.5 10.5 5.5 14.5 A6.5 6.5 0 0 0 18.5 14.5 C18.5 10.5 12 3 12 3 Z" fill={color} {...stroke} />
            <Path d="M9 14.5 A3 3 0 0 0 11 17.3" stroke={light} strokeWidth={1.6} strokeLinecap="round" fill="none" />
          </G>
        ) : form === 'inhaler' ? (
          <G>
            <Rect x={9} y={2.5} width={7} height={12} rx={2} fill={color} {...stroke} />
            <Path d="M6 13.5 H16 V19.5 A2 2 0 0 1 14 21.5 H6 Z" fill={light} {...stroke} />
          </G>
        ) : form === 'cream' ? (
          <G transform="rotate(-35 12 12)">
            <Path d="M7 4 H17 L15.5 17 H8.5 Z" fill={color} {...stroke} />
            <Rect x={9.5} y={17} width={5} height={4} rx={1} fill={light} {...stroke} />
            <Line x1={7} y1={6.5} x2={17} y2={6.5} {...stroke} />
          </G>
        ) : (
          <G transform="rotate(45 12 12)">
            <Rect x={9} y={6} width={6} height={11} rx={1} fill={light} {...stroke} />
            <Rect x={9} y={11} width={6} height={6} fill={color} />
            <Rect x={9} y={6} width={6} height={11} rx={1} fill="none" {...stroke} />
            <Line x1={12} y1={17} x2={12} y2={22} {...stroke} strokeLinecap="round" />
            <Line x1={12} y1={2} x2={12} y2={6} {...stroke} strokeLinecap="round" />
            <Line x1={9.5} y1={2} x2={14.5} y2={2} {...stroke} strokeLinecap="round" />
          </G>
        )}
      </Svg>
    </View>
  );
}
