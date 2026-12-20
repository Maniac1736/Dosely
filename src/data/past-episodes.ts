import type { Episode } from './episodes';
import { formatMonthYear } from './format';
import { strengthLabel } from './schedule';
import { outcomeSummary } from './outcomes';
import type { Medicine } from './types';

/** "Viral fever!" -> "viral fever": lower case letters and digits, single spaces. */
function normalizeProblem(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Shortest typed problem that is looked up, so "f" does not match everything. */
export const MIN_PROBLEM_LENGTH = 3;

/**
 * True if two "What is it for?" answers look like the same problem: the same words
 * ignoring case and punctuation, or one inside the other ("Fever" and "Viral fever").
 */
export function problemsMatch(a: string, b: string): boolean {
  const x = normalizeProblem(a);
  const y = normalizeProblem(b);
  if (x.length < MIN_PROBLEM_LENGTH || y.length < MIN_PROBLEM_LENGTH) return false;
  return x.includes(y) || y.includes(x);
}

/** The person's earlier episodes for a similar problem, newest first. */
export function findPastEpisodes(problem: string, episodes: Episode[], today: string): Episode[] {
  return episodes
    .filter((e) => e.startDate <= today && problemsMatch(problem, e.problem))
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
}

/** "A", "A and B", "A, B and C". */
function joinWords(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** "Azithromycin 500 mg for 3 days", or "Metformin 500 mg (ongoing)". */
function medicineText(medicine: Medicine): string {
  const name = [medicine.name, strengthLabel(medicine)].filter(Boolean).join(' ');
  const days = medicine.durationDays;
  if (days === null) return `${name} (ongoing)`;
  return `${name} for ${days} ${days === 1 ? 'day' : 'days'}`;
}

/**
 * The sentences of the "Last time you had this" card, e.g. "You had Fever in Mar 2026.",
 * "Dr. Sharma gave Azithromycin 500 mg for 3 days.", "Outcome: Recovered in 4 days."
 */
export function pastEpisodeSentences(episode: Episode): string[] {
  const { prescription } = episode;
  const when = formatMonthYear(prescription?.date ?? episode.startDate);
  const sentences = [`You had ${episode.problem} in ${when}.`];

  const doctor = prescription?.doctor ?? '';
  const medicines = joinWords(episode.medicines.map(medicineText));
  if (!medicines) sentences.push('No medicines were recorded.');
  else sentences.push(doctor ? `${doctor} gave ${medicines}.` : `You took ${medicines}.`);

  if (prescription?.outcome) sentences.push(`Outcome: ${outcomeSummary(prescription, episode)}.`);
  return sentences;
}
