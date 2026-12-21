// One icon file only (the package's main entry would bundle all ~1,500 icons).
import { PillIcon } from 'phosphor-react-native/src/icons/Pill';
import { StyleSheet, View } from 'react-native';

import { PersonColors, Radius } from '@/constants/theme';
import { medicineSeed } from '@/data/medicine-seed';
import { useResolvedScheme } from '@/hooks/use-theme';

/**
 * The one medicine icon in the app: a two-tone capsule (Phosphor "Pill", duotone) in the
 * medicine's own stable soft colour circle, the same for every medicine whatever its form.
 * Used everywhere a medicine is listed: Today, member detail, History, Profile and the
 * add form.
 */
export function MedicineIcon({ id }: { id: string }) {
  const palette = PersonColors[useResolvedScheme()];
  const { circle, onCircle } = palette[medicineSeed(id) % palette.length];
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.circle, { backgroundColor: circle }]}>
      <PillIcon size={26} weight="duotone" color={onCircle} duotoneColor={onCircle} duotoneOpacity={0.3} />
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
