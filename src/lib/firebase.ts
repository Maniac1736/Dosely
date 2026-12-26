import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getFirestore as getLiteFirestore } from 'firebase/firestore/lite';

// Values come from .env (see .env.example). Expo only inlines EXPO_PUBLIC_ variables
// when they are read as `process.env.NAME` directly, so each one is listed by name.
const firebaseConfig: FirebaseOptions = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const missing = Object.entries(firebaseConfig)
  .filter(([, value]) => !value)
  .map(([key]) => key);
if (missing.length > 0) {
  throw new Error(
    `Firebase config is missing: ${missing.join(', ')}. Copy .env.example to .env, fill it in, and restart Expo.`
  );
}

// Reuse the existing app on fast refresh instead of initialising twice.
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

/** Firestore database. Analytics is intentionally not set up. */
export const db = getFirestore(app);

/**
 * The same database through Firestore Lite: one request per read or write over plain
 * fetch. For marking doses (see data/dose-marks), which also happens from a reminder's
 * Taken and Skip with the app in the background: Android pauses JS timers there, and the
 * full SDK's connection waits on them, so its reads hang until the app is opened again.
 * Lite needs no timers.
 */
export const liteDb = getLiteFirestore(app);
