import { getRandomValues } from 'expo-crypto';

export const INVITE_CODE_LENGTH = 6;

/**
 * Letters and digits without the look-alikes 0/O and 1/I, so codes are easy to read out
 * and type. 32 characters, so each random byte maps to one evenly (256 / 32 = 8).
 * Keep in sync with the inviteCode pattern in firestore.rules.
 */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** A random 6-character invite code from a secure random source, e.g. "K7P2QX". */
export function generateInviteCode(): string {
  const bytes = getRandomValues(new Uint8Array(INVITE_CODE_LENGTH));
  return Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('');
}

/** Upper-cases what the user typed and drops spaces and dashes. */
export function normalizeInviteCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidInviteCode(code: string): boolean {
  return code.length === INVITE_CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c));
}
