import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FirebaseAuth from 'firebase/auth';
import type { Auth, Persistence, ReactNativeAsyncStorage } from 'firebase/auth';

import { app } from './firebase';

// On iOS and Android, Metro loads Firebase's React Native build, which exports
// getReactNativePersistence. TypeScript only sees the web typings, so the function is
// typed here by hand.
const { getReactNativePersistence } = FirebaseAuth as typeof FirebaseAuth & {
  getReactNativePersistence: (storage: ReactNativeAsyncStorage) => Persistence;
};

function createAuth(): Auth {
  try {
    // Saves the login in AsyncStorage so users stay logged in after closing the app.
    return FirebaseAuth.initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    // initializeAuth throws if Auth already exists (e.g. after a fast refresh).
    return FirebaseAuth.getAuth(app);
  }
}

/** Firebase Auth for iOS and Android, with the login kept in AsyncStorage. */
export const auth = createAuth();
