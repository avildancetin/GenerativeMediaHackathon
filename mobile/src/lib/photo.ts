import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Longest side sent to the backend. Smaller = faster upload and cheaper vision tokens. */
const MAX_SIDE = 1024;

/**
 * Resize + JPEG-compress a camera/gallery photo before upload.
 * Pass the asset's width/height from expo-image-picker so small photos are not upscaled.
 */
export async function preparePhoto(asset: { uri: string; width: number; height: number }): Promise<string> {
  const longest = Math.max(asset.width, asset.height);
  const context = ImageManipulator.manipulate(asset.uri);
  if (longest > MAX_SIDE) {
    context.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await context.renderAsync();
  const result = await image.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
  return result.uri;
}
