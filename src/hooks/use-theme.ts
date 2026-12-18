import { Colors, Shadows, TextScale } from '@/constants/theme';
import { usePreferences } from '@/data/preferences';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** 'light' or 'dark': the saved choice, or the phone's setting when it is System. */
export function useResolvedScheme(): 'light' | 'dark' {
  const system = useColorScheme();
  const { themeMode } = usePreferences();
  if (themeMode !== 'system') return themeMode;
  return system === 'dark' ? 'dark' : 'light';
}

/** The colours for the current mode. */
export function useTheme() {
  return Colors[useResolvedScheme()];
}

/** Card shadow for the current mode (none in dark mode). */
export function useShadows() {
  return Shadows[useResolvedScheme()];
}

/** How much to enlarge text: 1, 1.15 or 1.3, from the Text size setting. */
export function useFontScale(): number {
  return TextScale[usePreferences().textSize];
}
