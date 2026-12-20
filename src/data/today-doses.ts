import { addDays, timeOfDay } from './format';
import { memberDosesOn, type LogIndex } from './schedule';
import type { Dose, Medicine } from './types';

const isNight = (dose: Dose) => timeOfDay(dose.scheduledAt) === 'Night';

/** Only the Night compartment rolls over. Keep each dose's real date and log id. */
export function todayDoses(
  medicines: Medicine[],
  logs: LogIndex,
  uid: string,
  today: string,
  beforeMorning: boolean
) {
  const day = memberDosesOn(medicines, logs, uid, today);
  const timed = day.filter((d) => !d.medicine.anyTime);
  const lastNight = beforeMorning
    ? memberDosesOn(medicines, logs, uid, addDays(today, -1)).filter(
        (d) => !d.medicine.anyTime && isNight(d)
      )
    : [];
  return {
    day,
    tiles: beforeMorning ? [...timed.filter((d) => !isNight(d)), ...lastNight] : timed,
    lastNight,
    laterToday: beforeMorning ? timed.filter(isNight) : [],
  };
}
