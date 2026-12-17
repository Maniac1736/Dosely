import type { DoseLog, DoseStatus, Episode, FlaggedMedicine, Medicine, Member } from './types';

/** The member whose profile is shown on the Profile tab. */
export const CURRENT_MEMBER_ID = 'me';

export const members: Member[] = [
  { id: 'mom', name: 'Mom', relation: 'Mother', allergies: ['Penicillin'] },
  { id: 'dad', name: 'Dad', relation: 'Father', allergies: [] },
  { id: 'me', name: 'Me', relation: 'Self', allergies: ['Sulfa drugs', 'Peanuts'] },
];

/** ISO date (YYYY-MM-DD) for today plus `offsetDays`, in local time. */
function localIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

export const episodes: Episode[] = [
  // Ongoing episodes: these drive today's doses.
  {
    id: 'ep-mom-bp',
    memberId: 'mom',
    title: 'High blood pressure',
    startDate: '2025-11-10',
    endDate: null,
    doctor: 'Dr. Meera Rao',
    outcome: '',
    notes: 'Long-term medicine. Check BP every Sunday.',
  },
  {
    id: 'ep-mom-sugar',
    memberId: 'mom',
    title: 'Type 2 diabetes',
    startDate: '2024-06-02',
    endDate: null,
    doctor: 'Dr. Meera Rao',
    outcome: '',
    notes: 'HbA1c test every 3 months.',
  },
  {
    id: 'ep-dad-chol',
    memberId: 'dad',
    title: 'High cholesterol',
    startDate: '2025-08-21',
    endDate: null,
    doctor: 'Dr. Arjun Shah',
    outcome: '',
    notes: '',
  },
  {
    id: 'ep-me-throat',
    memberId: 'me',
    title: 'Throat infection',
    startDate: localIsoDate(-2),
    endDate: null,
    doctor: 'Dr. Kavya Iyer',
    outcome: '',
    notes: 'Warm salt-water gargles twice a day.',
  },

  // Past episodes.
  {
    id: 'ep-me-fever',
    memberId: 'me',
    title: 'Fever and cough',
    startDate: '2026-03-04',
    endDate: '2026-03-09',
    doctor: 'Dr. Kavya Iyer',
    outcome: 'Recovered in 5 days',
    notes: 'Viral fever. Rest and fluids.',
  },
  {
    id: 'ep-mom-uti',
    memberId: 'mom',
    title: 'Urinary infection',
    startDate: '2026-01-12',
    endDate: '2026-01-19',
    doctor: 'Dr. Meera Rao',
    outcome: 'Cleared after a full course',
    notes: '',
  },
  {
    id: 'ep-dad-back',
    memberId: 'dad',
    title: 'Lower back pain',
    startDate: '2025-10-02',
    endDate: '2025-10-16',
    doctor: 'Dr. Arjun Shah',
    outcome: 'Better with physiotherapy',
    notes: 'Avoid lifting heavy things.',
  },
  {
    id: 'ep-me-rash',
    memberId: 'me',
    title: 'Skin infection',
    startDate: '2025-07-15',
    endDate: '2025-07-22',
    doctor: 'Dr. Kavya Iyer',
    outcome: 'Allergic rash from the antibiotic. Switched medicine.',
    notes: 'Do not give sulfa antibiotics again.',
  },
];

export const medicines: Medicine[] = [
  // Ongoing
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

  // Past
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

/** Statuses to start with, so the demo shows a mix of done and pending doses. */
const initialStatuses: Record<string, DoseStatus> = {
  'med-amlodipine@08:00': 'taken',
  'med-metformin@08:00': 'taken',
  'med-atorvastatin@21:00': 'taken',
  'med-azithromycin@09:00': 'taken',
};

/** Today's dose logs for every medicine in an ongoing episode. */
export function buildTodaysDoses(): DoseLog[] {
  const today = localIsoDate();
  const ongoing = new Set(episodes.filter((e) => e.endDate === null).map((e) => e.id));

  return medicines
    .filter((m) => ongoing.has(m.episodeId))
    .flatMap((m) =>
      m.times.map((time) => ({
        id: `${m.id}@${today}T${time}`,
        medicineId: m.id,
        scheduledAt: `${today}T${time}:00`,
        status: initialStatuses[`${m.id}@${time}`] ?? 'pending',
      }))
    );
}
