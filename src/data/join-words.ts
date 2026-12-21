import type { TFunction } from '@/i18n';

/** "A", "A and B", "A, B and C", in the chosen language ("A, B y C", "A, B और C"). */
export function joinWords(t: TFunction, items: string[]): string {
  if (items.length <= 1) return items.join('');
  const head = items.slice(0, -1).join(t('list.separator'));
  return t('list.and', { head, last: items[items.length - 1] });
}
