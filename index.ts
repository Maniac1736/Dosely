// Dosely's entry file (package.json "main").
//
// The notification task comes first: when a reminder's Taken, Snooze, Skip or "Drank a
// glass" is tapped with the app fully closed, Android starts the JS headlessly and runs only
// this file, not the root layout. The task has to be defined in module scope here, before
// Expo Router loads, or Android finds "No task registered" and the tap does nothing.
import './src/lib/notification-task';

// Expo Router's own entry, always last.
import 'expo-router/entry';
