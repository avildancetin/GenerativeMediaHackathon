import * as ImagePicker from 'expo-image-picker';

import { preparePhoto } from './photo';

export type CaptureResult = { uri: string } | { denied: true } | null;

/**
 * Opens the camera straight away. Camera only, never the gallery: a report must be a fresh photo
 * taken on the spot (no old or generated images). Null when the citizen cancels.
 */
export async function captureIssuePhoto(): Promise<CaptureResult> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return { denied: true };
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.8 });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  try {
    return { uri: await preparePhoto(asset) };
  } catch {
    return { uri: asset.uri }; // resizing is an optimisation, not a requirement
  }
}
