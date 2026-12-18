import { addDays, toLocalIsoDate, toLocalIsoDateTime } from './format';
import type { DoseStatus, WithFood } from './types';

// Sample data for a later "Load demo data" option. The logged-in app does not use it.
// Its types are kept here because the real app's data (types.ts) has a different shape.

/** A person in the family whose medicines are tracked. */
export type Member = {
  id: string;
  name: string;
  /** Known allergies, e.g. "Penicillin". Empty if none. */
  allergies: string[];
};

/** How an episode ended. Shown as a badge. */
export type EpisodeOutcome = 'recovered' | 'partly-better' | 'no-change' | 'reaction';

/** One illness or health problem, and the doctor visit that treated it. */
export type Episode = {
  id: string;
  memberId: string;
  /** The problem, e.g. "Fever and cough". */
  title: string;
  /** ISO date, e.g. "2026-03-04". */
  startDate: string;
  /** ISO date, or null while the episode is still ongoing. */
  endDate: string | null;
  doctor: string;
  /** How it turned out. Null while the episode is ongoing. */
  outcome: EpisodeOutcome | null;
  /** Doctor's or patient's notes. Empty if none. */
  notes: string;
  /**
   * Prescription photo references: an image URL (real uploads, later) or a
   * "bundled:<name>" key for images shipped with the app (sample data).
   */
  prescriptionPhotos: string[];
};

/** A medicine prescribed during an episode. */
export type Medicine = {
  id: string;
  episodeId: string;
  memberId: string;
  name: string;
  /** e.g. "500 mg" */
  strength: string;
  /** 24-hour times of day, e.g. ["08:00", "21:00"]. */
  times: string[];
  withFood: WithFood;
  durationDays: number;
  /** ISO date the course started, if different from the episode's start date. */
  startDate?: string;
};

/** One scheduled dose of a medicine and whether it was taken. */
export type DoseLog = {
  id: string;
  medicineId: string;
  /** ISO date-time the dose is due. */
  scheduledAt: string;
  status: DoseStatus;
  /** Local ISO date-time the dose was marked taken. Only set when status is 'taken'. */
  takenAt?: string;
};

/** A medicine that caused a problem for a member and should be avoided. */
export type FlaggedMedicine = {
  id: string;
  memberId: string;
  name: string;
  reason: string;
};

/** In this order on the Family screen. */
export const members: Member[] = [
  { id: 'me', name: 'Me', allergies: ['Sulfa drugs', 'Peanuts'] },
  { id: 'mom', name: 'Mom', allergies: ['Penicillin'] },
  { id: 'dad', name: 'Dad', allergies: [] },
  { id: 'brother', name: 'Brother', allergies: ['Dust mites'] },
];

/** ISO date (YYYY-MM-DD) for today plus `offsetDays`, in local time. */
function localIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return toLocalIsoDate(d);
}

/** Placeholder prescription images shipped with the app (see src/data/photos.ts). */
const RX_1 = 'bundled:rx-sample-1';
const RX_2 = 'bundled:rx-sample-2';

export const episodes: Episode[] = [
  // Ongoing episodes: these drive today's doses.
  {
    id: 'ep-me-throat',
    memberId: 'me',
    title: 'Throat infection',
    startDate: localIsoDate(-2),
    endDate: null,
    doctor: 'Dr. Kavya Iyer',
    outcome: null,
    notes: 'Warm salt-water gargles twice a day.',
    prescriptionPhotos: [RX_1],
  },
  {
    id: 'ep-mom-bp',
    memberId: 'mom',
    title: 'High blood pressure',
    startDate: '2025-11-10',
    endDate: null,
    doctor: 'Dr. Meera Rao',
    outcome: null,
    notes: 'Long-term medicine. Check BP every Sunday.',
    prescriptionPhotos: [RX_2],
  },
  {
    id: 'ep-mom-sugar',
    memberId: 'mom',
    title: 'Type 2 diabetes',
    startDate: '2024-06-02',
    endDate: null,
    doctor: 'Dr. Meera Rao',
    outcome: null,
    notes: 'HbA1c test every 3 months.',
    prescriptionPhotos: [],
  },
  {
    id: 'ep-dad-chol',
    memberId: 'dad',
    title: 'High cholesterol',
    startDate: '2025-08-21',
    endDate: null,
    doctor: 'Dr. Arjun Shah',
    outcome: null,
    notes: '',
    prescriptionPhotos: [],
  },
  {
    id: 'ep-dad-acidity',
    memberId: 'dad',
    title: 'Acidity',
    startDate: localIsoDate(-5),
    endDate: null,
    doctor: 'Dr. Arjun Shah',
    outcome: null,
    notes: 'Avoid spicy food and late dinners.',
    prescriptionPhotos: [RX_1],
  },
  {
    id: 'ep-brother-ankle',
    memberId: 'brother',
    title: 'Sprained ankle',
    startDate: localIsoDate(-3),
    endDate: null,
    doctor: 'Dr. Arjun Shah',
    outcome: null,
    notes: 'Ice and rest. Keep the foot raised.',
    prescriptionPhotos: [RX_2],
  },
  {
    id: 'ep-brother-allergy',
    memberId: 'brother',
    title: 'Seasonal allergy',
    startDate: localIsoDate(-10),
    endDate: null,
    doctor: 'Dr. Kavya Iyer',
    outcome: null,
    notes: '',
    prescriptionPhotos: [],
  },

  // Past episodes: 1–2 per member, each with medicines, dose logs and a photo.
  {
    id: 'ep-brother-stomach',
    memberId: 'brother',
    title: 'Food poisoning',
    startDate: '2026-09-14',
    endDate: '2026-09-17',
    doctor: 'Dr. Kavya Iyer',
    outcome: 'recovered',
    notes: 'Recovered in 3 days. Plenty of fluids; avoid street food for a week.',
    prescriptionPhotos: [RX_1],
  },
  {
    id: 'ep-mom-knee',
    memberId: 'mom',
    title: 'Knee pain',
    startDate: '2026-08-04',
    endDate: '2026-08-14',
    doctor: 'Dr. Arjun Shah',
    outcome: 'partly-better',
    notes: 'Pain less on walking, still stiff in the morning. Physiotherapy suggested.',
    prescriptionPhotos: [RX_2],
  },
  {
    id: 'ep-brother-acne',
    memberId: 'brother',
    title: 'Acne',
    startDate: '2026-05-02',
    endDate: '2026-05-12',
    doctor: 'Dr. Kavya Iyer',
    outcome: 'no-change',
    notes: 'No clear change after 10 days. Referred to a skin specialist.',
    prescriptionPhotos: [RX_1],
  },
  {
    id: 'ep-me-fever',
    memberId: 'me',
    title: 'Fever and cough',
    startDate: '2026-03-03',
    endDate: '2026-03-08',
    doctor: 'Dr. Kavya Iyer',
    outcome: 'recovered',
    notes: 'Viral fever. Rest and fluids. Fever gone by day 3, cough by day 5.',
    prescriptionPhotos: [RX_1, RX_2],
  },
  {
    id: 'ep-mom-uti',
    memberId: 'mom',
    title: 'Urinary infection',
    startDate: '2026-01-12',
    endDate: '2026-01-19',
    doctor: 'Dr. Meera Rao',
    outcome: 'recovered',
    notes: 'Cleared after a full course. Drink more water.',
    prescriptionPhotos: [RX_1],
  },
  {
    id: 'ep-dad-back',
    memberId: 'dad',
    title: 'Lower back pain',
    startDate: '2025-10-02',
    endDate: '2025-10-16',
    doctor: 'Dr. Arjun Shah',
    outcome: 'partly-better',
    notes: 'Better with physiotherapy. Avoid lifting heavy things.',
    prescriptionPhotos: [RX_2],
  },
  {
    id: 'ep-me-rash',
    memberId: 'me',
    title: 'Skin infection',
    startDate: '2025-07-15',
    endDate: '2025-07-22',
    doctor: 'Dr. Kavya Iyer',
    outcome: 'reaction',
    notes:
      'Itchy rash on day 2 from Co-trimoxazole (a sulfa drug). Stopped it and switched to Cephalexin.',
    prescriptionPhotos: [RX_2, RX_1],
  },
];

export const medicines: Medicine[] = [
  // Ongoing: Me
  {
    id: 'med-azithromycin',
    episodeId: 'ep-me-throat',
    memberId: 'me',
    name: 'Azithromycin',
    strength: '500 mg',
    times: ['09:00'],
    withFood: 'before',
    durationDays: 3,
  },
  {
    id: 'med-paracetamol-me',
    episodeId: 'ep-me-throat',
    memberId: 'me',
    name: 'Paracetamol',
    strength: '650 mg',
    times: ['09:00', '14:00', '21:00'],
    withFood: 'after',
    durationDays: 5,
  },
  // Ongoing: Mom
  {
    id: 'med-amlodipine',
    episodeId: 'ep-mom-bp',
    memberId: 'mom',
    name: 'Amlodipine',
    strength: '5 mg',
    times: ['08:00'],
    withFood: 'after',
    durationDays: 365,
  },
  {
    id: 'med-metformin',
    episodeId: 'ep-mom-sugar',
    memberId: 'mom',
    name: 'Metformin',
    strength: '500 mg',
    times: ['08:00', '20:30'],
    withFood: 'with',
    durationDays: 365,
  },
  // Ongoing: Dad
  {
    id: 'med-pantoprazole',
    episodeId: 'ep-dad-acidity',
    memberId: 'dad',
    name: 'Pantoprazole',
    strength: '40 mg',
    times: ['07:30'],
    withFood: 'before',
    durationDays: 14,
  },
  {
    id: 'med-atorvastatin',
    episodeId: 'ep-dad-chol',
    memberId: 'dad',
    name: 'Atorvastatin',
    strength: '10 mg',
    times: ['21:00'],
    withFood: 'any',
    durationDays: 180,
  },
  // Ongoing: Brother
  {
    id: 'med-ibuprofen-brother',
    episodeId: 'ep-brother-ankle',
    memberId: 'brother',
    name: 'Ibuprofen',
    strength: '400 mg',
    times: ['08:30', '20:30'],
    withFood: 'after',
    durationDays: 5,
  },
  {
    id: 'med-cetirizine',
    episodeId: 'ep-brother-allergy',
    memberId: 'brother',
    name: 'Cetirizine',
    strength: '10 mg',
    times: ['22:00'],
    withFood: 'any',
    durationDays: 30,
  },

  // Past
  {
    id: 'med-ors',
    episodeId: 'ep-brother-stomach',
    memberId: 'brother',
    name: 'ORS solution',
    strength: '200 ml',
    times: ['09:00', '13:00', '17:00', '21:00'],
    withFood: 'any',
    durationDays: 3,
  },
  {
    id: 'med-ondansetron',
    episodeId: 'ep-brother-stomach',
    memberId: 'brother',
    name: 'Ondansetron',
    strength: '4 mg',
    times: ['09:00', '21:00'],
    withFood: 'before',
    durationDays: 2,
  },
  {
    id: 'med-aceclofenac',
    episodeId: 'ep-mom-knee',
    memberId: 'mom',
    name: 'Aceclofenac',
    strength: '100 mg',
    times: ['09:00', '21:00'],
    withFood: 'after',
    durationDays: 10,
  },
  {
    id: 'med-calcium',
    episodeId: 'ep-mom-knee',
    memberId: 'mom',
    name: 'Calcium + Vitamin D3',
    strength: '500 mg',
    times: ['14:00'],
    withFood: 'after',
    durationDays: 10,
  },
  {
    id: 'med-doxycycline',
    episodeId: 'ep-brother-acne',
    memberId: 'brother',
    name: 'Doxycycline',
    strength: '100 mg',
    times: ['09:00'],
    withFood: 'after',
    durationDays: 10,
  },
  {
    id: 'med-paracetamol-fever',
    episodeId: 'ep-me-fever',
    memberId: 'me',
    name: 'Paracetamol',
    strength: '500 mg',
    times: ['08:00', '14:00', '20:00'],
    withFood: 'after',
    durationDays: 5,
  },
  {
    id: 'med-cough-syrup',
    episodeId: 'ep-me-fever',
    memberId: 'me',
    name: 'Dextromethorphan syrup',
    strength: '10 ml',
    times: ['21:00'],
    withFood: 'after',
    durationDays: 5,
  },
  {
    id: 'med-nitrofurantoin',
    episodeId: 'ep-mom-uti',
    memberId: 'mom',
    name: 'Nitrofurantoin',
    strength: '100 mg',
    times: ['08:00', '20:00'],
    withFood: 'with',
    durationDays: 7,
  },
  {
    id: 'med-ibuprofen',
    episodeId: 'ep-dad-back',
    memberId: 'dad',
    name: 'Ibuprofen',
    strength: '400 mg',
    times: ['08:00', '20:00'],
    withFood: 'after',
    durationDays: 7,
  },
  {
    id: 'med-thiocolchicoside',
    episodeId: 'ep-dad-back',
    memberId: 'dad',
    name: 'Thiocolchicoside',
    strength: '4 mg',
    times: ['20:00'],
    withFood: 'after',
    durationDays: 5,
  },
  {
    id: 'med-cotrimoxazole',
    episodeId: 'ep-me-rash',
    memberId: 'me',
    name: 'Co-trimoxazole',
    strength: '960 mg',
    times: ['08:00', '20:00'],
    withFood: 'after',
    durationDays: 2,
  },
  {
    id: 'med-cephalexin',
    episodeId: 'ep-me-rash',
    memberId: 'me',
    name: 'Cephalexin',
    strength: '500 mg',
    times: ['08:00', '14:00', '20:00'],
    withFood: 'any',
    durationDays: 5,
    startDate: '2025-07-17',
  },
];

export const flaggedMedicines: FlaggedMedicine[] = [
  {
    id: 'flag-me-cotrimoxazole',
    memberId: 'me',
    name: 'Co-trimoxazole',
    reason: 'Caused an itchy rash (Jul 2025). Sulfa drug.',
  },
  {
    id: 'flag-mom-amoxicillin',
    memberId: 'mom',
    name: 'Amoxicillin',
    reason: 'Penicillin allergy. Swelling and hives.',
  },
];

/**
 * Doses already taken when the app opens, so the demo shows a mix. Key is
 * "medicineId@scheduled time", value is the time it was taken. A dose is only marked
 * taken if that time has already passed today.
 */
const initiallyTaken: Record<string, string> = {
  'med-azithromycin@09:00': '09:05',
  'med-amlodipine@08:00': '08:10',
  'med-metformin@08:00': '08:10',
  'med-pantoprazole@07:30': '07:35',
};

/** Today's dose logs for every medicine in an ongoing episode. */
export function buildTodaysDoses(now: Date = new Date()): DoseLog[] {
  const today = toLocalIsoDate(now);
  const nowIso = toLocalIsoDateTime(now);
  const ongoing = new Set(episodes.filter((e) => e.endDate === null).map((e) => e.id));

  return medicines
    .filter((m) => ongoing.has(m.episodeId))
    .flatMap((m) =>
      m.times.map((time): DoseLog => {
        const dose: DoseLog = {
          id: `${m.id}@${today}T${time}`,
          medicineId: m.id,
          scheduledAt: `${today}T${time}:00`,
          status: 'pending',
        };
        const takenTime = initiallyTaken[`${m.id}@${time}`];
        const takenAt = takenTime && `${today}T${takenTime}:00`;
        // Plain string comparison works because both are local ISO date-times.
        return takenAt && takenAt <= nowIso ? { ...dose, status: 'taken', takenAt } : dose;
      })
    );
}

/**
 * Doses in past courses that were not taken, by position in the course (0 = first dose).
 * Odd positions are logged as skipped, even ones as never marked (missed).
 */
const pastGaps: Record<string, number[]> = {
  'med-paracetamol-fever': [8, 13],
  'med-cough-syrup': [3],
  'med-nitrofurantoin': [11],
  'med-ibuprofen': [6, 13],
  'med-ors': [5, 10],
  'med-aceclofenac': [4, 15, 19],
  'med-calcium': [7],
  'med-doxycycline': [6],
  'med-cephalexin': [12],
};

/** Every dose of every medicine in a finished episode, as it was logged at the time. */
function buildPastDoseLogs(): DoseLog[] {
  const finished = new Map(episodes.filter((e) => e.endDate !== null).map((e) => [e.id, e]));
  const logs: DoseLog[] = [];

  for (const m of medicines) {
    const episode = finished.get(m.episodeId);
    if (!episode) continue;
    const start = m.startDate ?? episode.startDate;
    const gaps = pastGaps[m.id] ?? [];
    let index = 0;
    for (let day = 0; day < m.durationDays; day++) {
      const date = addDays(start, day);
      for (const time of m.times) {
        const scheduledAt = `${date}T${time}:00`;
        const id = `${m.id}@${date}T${time}`;
        if (gaps.includes(index)) {
          logs.push({ id, medicineId: m.id, scheduledAt, status: index % 2 ? 'skipped' : 'pending' });
        } else {
          // Taken a few minutes after the scheduled time.
          const minutes = Number(time.slice(3)) + (index % 3) * 4;
          const takenAt = `${date}T${time.slice(0, 3)}${String(minutes).padStart(2, '0')}:00`;
          logs.push({ id, medicineId: m.id, scheduledAt, status: 'taken', takenAt });
        }
        index++;
      }
    }
  }
  return logs;
}

/** Dose history for finished episodes. Today's doses live in the dose store instead. */
export const pastDoseLogs: DoseLog[] = buildPastDoseLogs();
