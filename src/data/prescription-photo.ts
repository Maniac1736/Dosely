import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import i18n from '@/i18n';

import type { PrescriptionPhoto } from './types';

/** Longest side of a saved photo, in pixels. Enough to read handwriting. */
const MAX_SIDE = 1280;

/**
 * Photos are stored as base64 text in a Firestore document, which can hold at most 1 MiB.
 * Base64 is a third bigger than the JPEG itself, so the size checked here is the stored
 * text: we aim for under 500 KB and never store more than 900 KB.
 */
export const MAX_PHOTO_BYTES = 900 * 1024;
const MAX_BYTES = MAX_PHOTO_BYTES;

/** Tried in order until the photo is small enough. The first one usually is. */
const ATTEMPTS = [
  { side: MAX_SIDE, compress: 0.6 },
  { side: MAX_SIDE, compress: 0.45 },
  { side: 1024, compress: 0.4 },
  { side: 800, compress: 0.35 },
];

export type PhotoSource = 'camera' | 'library';

export class PhotoPermissionError extends Error {}

/**
 * Opens the camera or the photo library and returns the photo resized and compressed,
 * ready to save. Null if the user cancelled.
 */
export async function pickPrescriptionPhoto(source: PhotoSource): Promise<PrescriptionPhoto | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new PhotoPermissionError(i18n.t('photos.cameraPermission'));
    }
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: 'images', quality: 1 };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return compressPhoto(asset.uri, asset.width, asset.height);
}

/**
 * Resizes to at most 1280 px on the longest side and saves as JPEG (quality 0.6), which
 * is usually well under 500 KB. If it is still over 900 KB, compresses more.
 */
export async function compressPhoto(
  uri: string,
  width: number,
  height: number
): Promise<PrescriptionPhoto> {
  for (const attempt of ATTEMPTS) {
    const photo = await render(uri, width, height, attempt.side, attempt.compress);
    if (photo.base64.length <= MAX_BYTES) return photo;
  }
  throw new Error(i18n.t('photos.tooLarge'));
}

async function render(
  uri: string,
  width: number,
  height: number,
  side: number,
  compress: number
): Promise<PrescriptionPhoto> {
  const context = ImageManipulator.manipulate(uri);
  // Only shrink, never enlarge. Resizing one side keeps the shape.
  if (Math.max(width, height) > side) {
    context.resize(width >= height ? { width: side, height: null } : { width: null, height: side });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
  context.release();
  image.release();
  if (!saved.base64) throw new Error(i18n.t('photos.prepareFailed'));
  return { uri: saved.uri, base64: saved.base64, width: saved.width, height: saved.height };
}

/** An image source for a stored photo. */
export function photoDataUri(base64: string): string {
  return `data:image/jpeg;base64,${base64}`;
}
