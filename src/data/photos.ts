import type { ImageSource } from 'expo-image';

/** Images shipped with the app, referenced from sample data as "bundled:<name>". */
const BUNDLED_PHOTOS: Record<string, number> = {
  'bundled:rx-sample-1': require('@/assets/images/prescriptions/rx-sample-1.png'),
  'bundled:rx-sample-2': require('@/assets/images/prescriptions/rx-sample-2.png'),
};

/** Turns a prescriptionPhotos entry into an image source: a bundled image or a URL. */
export function photoSource(ref: string): ImageSource | number {
  return BUNDLED_PHOTOS[ref] ?? { uri: ref };
}
