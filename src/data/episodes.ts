import { addDays, formatMonthYear } from './format';
import { courseEndDate } from './schedule';
import type { Medicine } from './types';

/**
 * Medicines for the same problem that start within this many days of the last one
 * ending belong to the same episode. A later return of the problem is a new episode.
 */
const SAME_EPISODE_GAP_DAYS = 14;

/** One illness or health problem, made of the medicines taken for it. */
export type Episode = {
  /** The id of its first medicine, so the link stays the same while it grows. */
  id: string;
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

export type EpisodeState = 'upcoming' | 'ongoing' | 'finished';

const NO_PROBLEM = 'Other medicines';

/** Groups medicines by their "What is it for?" answer into episodes, newest first. */
export function groupIntoEpisodes(medicines: Medicine[]): Episode[] {
  const byProblem = new Map<string, Medicine[]>();
  for (const medicine of medicines) {
    const key = medicine.problem.trim().toLowerCase();
    byProblem.set(key, [...(byProblem.get(key) ?? []), medicine]);
  }

  const episodes: Episode[] = [];
  for (const group of byProblem.values()) {
    const sorted = [...group].sort(
      (a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id)
    );
    let current: Episode | null = null;
    for (const medicine of sorted) {
      const end = courseEndDate(medicine);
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
        const problem = medicine.problem.trim() || NO_PROBLEM;
        current = {
          id: medicine.id,
          problem,
          title: `${problem} – ${formatMonthYear(medicine.startDate)}`,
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
  if (episode.endDate === null || episode.endDate >= today) return 'ongoing';
  return 'finished';
}
