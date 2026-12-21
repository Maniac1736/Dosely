import i18n from '@/i18n';

/** Error codes from Firebase look like "auth/wrong-password" or "permission-denied". */
function errorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return typeof error.code === 'string' ? error.code : null;
  }
  return null;
}

/** Firebase error codes with a message of their own (see "errors.auth" and "errors.data"). */
const AUTH_CODES: Record<string, string> = {
  // With email enumeration protection on, Firebase reports a wrong password and an
  // unknown email the same way, as invalid-credential.
  'auth/invalid-credential': 'invalidCredential',
  'auth/wrong-password': 'wrongPassword',
  'auth/user-not-found': 'userNotFound',
  'auth/email-already-in-use': 'emailInUse',
  'auth/weak-password': 'weakPassword',
  'auth/password-does-not-meet-requirements': 'passwordRequirements',
  'auth/invalid-email': 'invalidEmail',
  'auth/missing-email': 'missingEmail',
  'auth/missing-password': 'missingPassword',
  'auth/user-disabled': 'userDisabled',
  'auth/too-many-requests': 'tooManyRequests',
  'auth/network-request-failed': 'offline',
  'auth/operation-not-allowed': 'operationNotAllowed',
};

const DATA_CODES: Record<string, string> = {
  'permission-denied': 'permissionDenied',
  unavailable: 'offline',
  'deadline-exceeded': 'slow',
  'not-found': 'notFound',
  unauthenticated: 'loggedOut',
};

/** A clear sentence for a failed login or sign-up, in the chosen language. */
export function authErrorMessage(error: unknown): string {
  const code = errorCode(error);
  const key = code ? AUTH_CODES[code] : undefined;
  if (key) return i18n.t(`errors.auth.${key}` as 'errors.auth.offline');
  return dataErrorMessage(error);
}

/** A clear sentence for a failed database read or write, in the chosen language. */
export function dataErrorMessage(error: unknown): string {
  const code = errorCode(error);
  const key = code ? DATA_CODES[code] : undefined;
  if (key) return i18n.t(`errors.data.${key}` as 'errors.data.offline');
  if (code) return i18n.t('errors.somethingWrongCode', { code });
  // Our own errors (thrown with i18n.t) are already in the chosen language.
  if (error instanceof Error && error.message) return error.message;
  return i18n.t('errors.somethingWrong');
}
