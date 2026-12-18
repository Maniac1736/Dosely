import { getAuth } from 'firebase/auth';

import { app } from './firebase';

/**
 * Firebase Auth for web. The default web persistence (IndexedDB) keeps users logged in.
 * iOS and Android use firebase-auth.native.ts instead.
 */
export const auth = getAuth(app);
