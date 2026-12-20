import { MEDICINE_FORMS, type MedicineForm } from '@/data/types';
import { auth } from '@/lib/firebase-auth';

/**
 * The Dosely AI server reads a prescription photo and returns what is written on it. The
 * server holds the Gemini key; the app only sends the user's Firebase ID token. The photo
 * goes to this server and nowhere else, and is never logged here.
 */

/** What the server could read for one medicine. Null means it could not read that field. */
export type ReadMedicine = {
  name: string;
  /** As written, e.g. "650 mg". */
  strength: string | null;
  form: MedicineForm | 'other' | null;
  /** Amount per dose, e.g. "1", "1/2", "5 ml". */
  amount: string | null;
  food: 'before' | 'after' | 'with' | 'any' | null;
  howOften: {
    type: 'daily' | 'everyNDays' | 'weekdays' | 'asNeeded' | null;
    interval: number | null;
    /** 0 Sunday to 6 Saturday. */
    weekdays: number[] | null;
  };
  /** "HH:MM", 24-hour. */
  times: string[] | null;
  durationDays: number | null;
  notes: string | null;
  /** Fields the server was not sure about, e.g. "strength" or "times". */
  uncertain: string[];
};

export type PrescriptionReading = {
  problem: string | null;
  doctor: string | null;
  /** YYYY-MM-DD. */
  date: string | null;
  medicines: ReadMedicine[];
  /** Things the user should know, in words for them. */
  warnings: string[];
};

/**
 * Why reading failed. Each kind has a message that sends the user to typing the
 * medicines in, so a failed read is never a dead end. `cancelled` means the user
 * tapped Cancel: say nothing.
 */
export type ReadErrorKind = 'offline' | 'rateLimited' | 'unavailable' | 'cancelled';

const MESSAGES: Record<ReadErrorKind, string> = {
  offline: "You're offline. You can type the medicines in instead.",
  rateLimited: 'Too many scans for now. Try again in a while, or type them in.',
  unavailable: "Couldn't read the prescription right now. You can type it in.",
  cancelled: '',
};

export class ReadPrescriptionError extends Error {
  constructor(readonly kind: ReadErrorKind) {
    super(MESSAGES[kind]);
    this.name = 'ReadPrescriptionError';
  }
}

const SERVER_URL = (process.env.EXPO_PUBLIC_AI_SERVER_URL ?? '').trim().replace(/\/+$/, '');
const TIMEOUT_MS = 45_000;

/**
 * Sends the photo to the AI server and returns what it read. Gives up after 45 seconds.
 * Pass `signal` to let the user cancel. Throws ReadPrescriptionError, whose message is
 * ready to show.
 */
export async function readPrescription(
  imageBase64: string,
  mimeType: 'image/jpeg' | 'image/png',
  { signal }: { signal?: AbortSignal } = {}
): Promise<PrescriptionReading> {
  if (signal?.aborted) throw new ReadPrescriptionError('cancelled');
  const user = auth.currentUser;
  if (!SERVER_URL || !user) throw new ReadPrescriptionError('unavailable');

  // One deadline for the whole read, a token refresh and retry included.
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);
  const onCancel = () => controller.abort();
  signal?.addEventListener('abort', onCancel);

  const failure = (): ReadPrescriptionError =>
    new ReadPrescriptionError(signal?.aborted ? 'cancelled' : timedOut ? 'unavailable' : 'offline');

  const send = async (forceRefresh: boolean): Promise<Response> => {
    let token: string;
    try {
      token = await user.getIdToken(forceRefresh);
    } catch {
      // Refreshing a token needs the network.
      throw failure();
    }
    if (controller.signal.aborted) throw failure();
    try {
      return await fetch(`${SERVER_URL}/v1/read-prescription`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ imageBase64, mimeType }),
        signal: controller.signal,
      });
    } catch {
      // Aborted (cancel or timeout), or no network at all.
      throw failure();
    }
  };

  try {
    let response = await send(false);
    // An expired token: refresh it once and try again.
    if (response.status === 401) response = await send(true);

    if (response.status === 429) throw new ReadPrescriptionError('rateLimited');
    if (!response.ok) throw new ReadPrescriptionError('unavailable');

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw signal?.aborted || timedOut ? failure() : new ReadPrescriptionError('unavailable');
    }
    const reading = toReading(body);
    if (!reading) throw new ReadPrescriptionError('unavailable');
    return reading;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onCancel);
  }
}

// ---------- checking the answer (the server checks too, but the app does not trust it) ----------

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

const oneOf = <T extends string>(v: unknown, options: readonly T[]): T | null =>
  options.includes(v as T) ? (v as T) : null;

const whole = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null;

const record = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

const FORMS = [...MEDICINE_FORMS, 'other'] as const;
const FOODS = ['before', 'after', 'with', 'any'] as const;
const HOW_OFTEN = ['daily', 'everyNDays', 'weekdays', 'asNeeded'] as const;

function toMedicine(raw: unknown): ReadMedicine | null {
  const m = record(raw);
  // Keep a partial medicine even when the reader missed its name.
  if (Object.keys(m).length === 0) return null;
  const name = text(m.name) ?? '';
  const how = record(m.howOften);
  const weekdays = Array.isArray(how.weekdays)
    ? how.weekdays.map((d) => whole(d, 0, 6)).filter((d): d is number => d !== null)
    : null;
  const times = Array.isArray(m.times)
    ? m.times.filter((t): t is string => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t))
    : null;
  return {
    name,
    strength: text(m.strength),
    form: oneOf(m.form, FORMS),
    amount: text(m.amount),
    food: oneOf(m.food, FOODS),
    howOften: {
      type: oneOf(how.type, HOW_OFTEN),
      interval: whole(how.interval, 1, 365),
      weekdays: weekdays && weekdays.length > 0 ? weekdays : null,
    },
    times: times && times.length > 0 ? times : null,
    durationDays: whole(m.durationDays, 1, 3650),
    notes: text(m.notes),
    uncertain: Array.isArray(m.uncertain)
      ? m.uncertain.filter((f): f is string => typeof f === 'string')
      : [],
  };
}

function toReading(raw: unknown): PrescriptionReading | null {
  const r = record(raw);
  if (!Array.isArray(r.medicines)) return null;
  const uncertain = Array.isArray(r.uncertain) ? r.uncertain : [];
  const date = text(r.date);
  return {
    problem: uncertain.includes('problem') ? null : text(r.problem),
    doctor: uncertain.includes('doctor') ? null : text(r.doctor),
    date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    medicines: r.medicines.map(toMedicine).filter((m): m is ReadMedicine => m !== null),
    warnings: Array.isArray(r.warnings)
      ? r.warnings.map(text).filter((w): w is string => w !== null).slice(0, 10)
      : [],
  };
}
