import { episodes, flaggedMedicines, medicines, members, pastDoseLogs } from './sample-data';
import type { DoseLog, Episode, Medicine, Member } from './sample-data';

const memberMap = new Map(members.map((m) => [m.id, m]));
const medicineMap = new Map(medicines.map((m) => [m.id, m]));
const episodeMap = new Map(episodes.map((e) => [e.id, e]));

export function getEpisode(id: string): Episode | undefined {
  return episodeMap.get(id);
}

/** Logged doses from finished courses for one medicine, oldest first. */
export function pastDosesForMedicine(medicineId: string): DoseLog[] {
  return pastDoseLogs.filter((d) => d.medicineId === medicineId);
}

export function getMember(id: string): Member | undefined {
  return memberMap.get(id);
}

export function getMedicine(id: string): Medicine | undefined {
  return medicineMap.get(id);
}

export function medicinesForEpisode(episodeId: string): Medicine[] {
  return medicines.filter((m) => m.episodeId === episodeId);
}

export function flaggedMedicinesFor(memberId: string) {
  return flaggedMedicines.filter((f) => f.memberId === memberId);
}

/** All episodes, newest first. */
export function episodesNewestFirst(): Episode[] {
  return [...episodes].sort((a, b) => b.startDate.localeCompare(a.startDate));
}

/** Doses that belong to a member, using the medicine each dose is for. */
export function dosesForMember(doses: DoseLog[], memberId: string): DoseLog[] {
  return doses.filter((d) => getMedicine(d.medicineId)?.memberId === memberId);
}
