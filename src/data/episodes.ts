import type { TFunction } from '@/i18n';

import { addDays, formatMonthYear } from './format';
import { isActive, isStopped, lastDueDate } from './schedule';
import type { Medicine, Prescription } from './types';

/**
 * Medicines for the same problem that start within this many days of the last one
 * ending belong to the same episode. A later return of the problem is a new episode.
 */
const SAME_EPISODE_GAP_DAYS = 14;

/**
 * One illness or health problem: a prescription and its medicines, or (for medicines
 * added before prescriptions existed) medicines grouped by what they were for.
 */
export type Episode = {
  /** The prescription's id, or for older medicines the id of the first one. */
  id: string;
  /** Null for older medicines that were added without a prescription. */
  prescription: Prescription | null;
  /** What the medicines were for, e.g. "Fever". */
  problem: string;
  /** e.g. "Fever – Dec 2026". */
  title: string;
  startDate: string;
  /** Last day of the last course, or null if any of its medicines is ongoing. */
  endDate: string | null;
  /** Earliest start first. */
  medicines: Medicine[];
};

/** stopped: nothing left to take, and at least one medicine was stopped early. */
export type EpisodeState = 'upcoming' | 'ongoing' | 'finished' | 'stopped';

/**
 * Last day of the last course, or null if any is ongoing. A course ends on its last due day
 * (see lastDueDate), so "Mon, Wed and Fri for 10 days" ends on its last Friday.
 */
function lastDay(medicines: Medicine[], fallback: string): string | null {
  let last = fallback;
  for (const medicine of medicines) {
    const end = lastDueDate(medicine);
    if (end === null) return null;
    if (end > last) last = end;
  }
  return last;
}

/**
 * One episode per prescription, plus older medicines (without a prescription) grouped by
 * their "What is it for?" answer. Newest first.
 */
export function groupIntoEpisodes(
  t: TFunction,
  medicines: Medicine[],
  prescriptions: Prescription[] = []
): Episode[] {
  const prescriptionIds = new Set(prescriptions.map((p) => p.id));
  const episodes: Episode[] = prescriptions.map((prescription) => {
    const own = medicines
      .filter((m) => m.prescriptionId === prescription.id)
      .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name));
    const firstStart = own[0]?.startDate;
    const startDate =
      firstStart && firstStart < prescription.date ? firstStart : prescription.date;
    // What it is for stays as typed (or as read from the prescription); only the fallback
    // is translated.
    const problem = prescription.problem || t('episodes.prescription');
    return {
      id: prescription.id,
      prescription,
      problem,
      title: t('episodes.title', { problem, date: formatMonthYear(t, prescription.date) }),
      startDate,
      endDate: lastDay(own, prescription.date),
      medicines: own,
    };
  });

  const byProblem = new Map<string, Medicine[]>();
  for (const medicine of medicines) {
    if (prescriptionIds.has(medicine.prescriptionId)) continue;
    const key = medicine.problem.trim().toLowerCase();
    byProblem.set(key, [...(byProblem.get(key) ?? []), medicine]);
  }

  for (const group of byProblem.values()) {
    const sorted = [...group].sort(
      (a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id)
    );
    let current: Episode | null = null;
    for (const medicine of sorted) {
      const end = lastDueDate(medicine);
      const joins =
        current !== null &&
        (current.endDate === null ||
          medicine.startDate <= addDays(current.endDate, SAME_EPISODE_GAP_DAYS));
      if (current && joins) {
        current.medicines.push(medicine);
        current.endDate =
          current.endDate === null || end === null
            ? null
            : end > current.endDate
              ? end
              : current.endDate;
      } else {
        const problem = medicine.problem.trim() || t('episodes.otherMedicines');
        current = {
          id: medicine.id,
          prescription: null,
          problem,
          title: t('episodes.title', { problem, date: formatMonthYear(t, medicine.startDate) }),
          startDate: medicine.startDate,
          endDate: end,
          medicines: [medicine],
        };
        episodes.push(current);
      }
    }
  }

  return episodes.sort(
    (a, b) => b.startDate.localeCompare(a.startDate) || a.title.localeCompare(b.title)
  );
}

export function episodeState(episode: Episode, today: string): EpisodeState {
  if (today < episode.startDate) return 'upcoming';
  const stopped = episode.medicines.some((m) => isStopped(m, today));
  if (episode.medicines.length > 0) {
    if (episode.medicines.some((m) => isActive(m, today))) return 'ongoing';
    return stopped ? 'stopped' : 'finished';
  }
  if (episode.endDate === null || episode.endDate >= today) return 'ongoing';
  return 'finished';
}
