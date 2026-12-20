/** Stable across devices, edits, list reordering and app restarts. */
export function medicineSeed(id: string): number {
  let seed = 0;
  for (let i = 0; i < id.length; i++) seed = (Math.imul(seed, 31) + id.charCodeAt(i)) >>> 0;
  return seed;
}
