/** Error codes from Firebase look like "auth/wrong-password" or "permission-denied". */
function errorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return typeof error.code === 'string' ? error.code : null;
  }
  return null;
}

const AUTH_MESSAGES: Record<string, string> = {
  // With email enumeration protection on, Firebase reports a wrong password and an
  // unknown email the same way, as invalid-credential.
  'auth/invalid-credential': 'Wrong email or password. Please check them and try again.',
  'auth/wrong-password': 'Wrong password. Please try again.',
  'auth/user-not-found': 'No account uses this email. Check it, or create an account.',
  'auth/email-already-in-use': 'An account with this email already exists. Log in instead.',
  'auth/weak-password': 'That password is too weak. Use at least 6 characters.',
  'auth/password-does-not-meet-requirements': 'That password is too weak. Try a longer one.',
  'auth/invalid-email': 'That email address does not look right. Please check it.',
  'auth/missing-email': 'Please enter your email.',
  'auth/missing-password': 'Please enter your password.',
  'auth/user-disabled': 'This account has been turned off. Ask the family admin for help.',
  'auth/too-many-requests': 'Too many tries. Please wait a few minutes and try again.',
  'auth/network-request-failed': 'No internet connection. Please check it and try again.',
  'auth/operation-not-allowed':
    'Email and password login is not turned on for this Firebase project (Authentication → Sign-in method).',
};

const FIRESTORE_MESSAGES: Record<string, string> = {
  'permission-denied':
    'Not allowed by the database rules. Make sure the latest firestore.rules are published.',
  unavailable: 'No internet connection. Please check it and try again.',
  'deadline-exceeded': 'The connection is too slow. Please try again.',
  'not-found': 'That could not be found. It may have been deleted.',
  unauthenticated: 'You are logged out. Please log in again.',
};

/** A clear sentence for a failed login or sign-up. */
export function authErrorMessage(error: unknown): string {
  const code = errorCode(error);
  if (code && AUTH_MESSAGES[code]) return AUTH_MESSAGES[code];
  return dataErrorMessage(error);
}

/** A clear sentence for a failed database read or write. */
export function dataErrorMessage(error: unknown): string {
  const code = errorCode(error);
  if (code && FIRESTORE_MESSAGES[code]) return FIRESTORE_MESSAGES[code];
  if (code) return `Something went wrong (${code}). Please try again.`;
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}
