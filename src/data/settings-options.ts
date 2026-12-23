import type { ThemeMode } from '@/data/preferences';
import type { TFunction } from '@/i18n';

export const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark'];

/** "System", "Light", "Dark". */
export function themeLabel(t: TFunction, mode: ThemeMode): string {
  return t(`personalise.theme.${mode}`);
}

/** "110%" for a text scale of 1.1. */
export function textScalePercent(t: TFunction, scale: number): string {
  return t('personalise.textSizePercent', { percent: Math.round(scale * 100) });
}
