// Iconify gives these distinct SVG modules the same data.d.ts declaration.
/* eslint-disable import/no-duplicates */
import inhaler from '@iconify-icons/healthicons/asthma-inhaler';
import drops from '@iconify-icons/healthicons/drop-medicine';
import liquid from '@iconify-icons/healthicons/liquid-medicine';
import medicines from '@iconify-icons/healthicons/medicines';
import tablets from '@iconify-icons/healthicons/pills-2';
import injection from '@iconify-icons/healthicons/syringe';
import cream from '@iconify-icons/healthicons/topical-medicine';
/* eslint-enable import/no-duplicates */
import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { PersonColors, Radius } from '@/constants/theme';
import { medicineSeed } from '@/data/medicine-seed';
import type { MedicineForm } from '@/data/types';
import { useResolvedScheme } from '@/hooks/use-theme';

function svg(icon: typeof medicines) {
  return `<svg viewBox="0 0 ${icon.width} ${icon.height}">${icon.body}</svg>`;
}

// Health Icons groups the capsule with two tablets. Frame just its original path.
const capsulePath = medicines.body.match(/<path [^>]*\/>/g)?.at(-1);
const capsule = capsulePath
  ? `<svg viewBox="13 19 29 29" fill="currentColor">${capsulePath}</svg>`
  : svg(medicines);

const icons: Record<MedicineForm, string> = {
  tablet: svg(tablets),
  capsule,
  softgel: capsule,
  liquid: svg(liquid),
  drops: svg(drops),
  inhaler: svg(inhaler),
  cream: svg(cream),
  injection: svg(injection),
};
const generic = svg(medicines);

export function MedicineIcon({ id, form }: { id: string; form?: MedicineForm | null }) {
  const palette = PersonColors[useResolvedScheme()];
  const { circle, onCircle } = palette[medicineSeed(id) % palette.length];
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.circle, { backgroundColor: circle }]}>
      <SvgXml xml={(form && icons[form]) ?? generic} width={26} height={26} color={onCircle} />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
