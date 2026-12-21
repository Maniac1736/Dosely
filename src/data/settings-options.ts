import type { TextSize } from '@/constants/theme';
import type { ThemeMode } from '@/data/preferences';
import type { TFunction } from '@/i18n';

export const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark'];
export const TEXT_SIZES: TextSize[] = ['normal', 'large', 'extraLarge'];

/** "System", "Light", "Dark". */
export function themeLabel(t: TFunction, mode: ThemeMode): string {
  return t(`personalise.theme.${mode}`);
}

/** "Normal", "Large", "Extra large". */
export function textSizeLabel(t: TFunction, size: TextSize): string {
  return t(`personalise.textSize.${size}`);
}
