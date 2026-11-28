// Image work in Node (sharp): shrink before upload, blur faces and plates before publishing.
import sharp, { type OverlayOptions } from 'sharp';
import { config } from '../config.ts';

export interface PreparedImage {
  bytes: Uint8Array;
  mime: string;
  ext: string;
}

/**
 * Upright, at most `photoMaxPx` on the long edge, JPEG. Drops EXIF (including the phone's GPS
 * position and device data), so neither the private copy nor the public one carries it. Fewer
 * pixels also means fewer vision tokens and faster fal calls. An image sharp cannot read (e.g. HEIC
 * without libheif) is passed through unchanged; the privacy job then withholds it (fail closed).
 */
export async function prepareImage(bytes: Uint8Array, mime: string, ext: string): Promise<PreparedImage> {
  try {
    const max = config.pipeline.photoMaxPx;
    const out = await sharp(bytes)
      .rotate() // apply the EXIF orientation before the metadata is dropped
      .resize(max, max, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();
    return { bytes: new Uint8Array(out), mime: 'image/jpeg', ext: 'jpg' };
  } catch (err) {
    console.warn(`[image] could not shrink ${mime}: ${(err as Error).message}`);
    return { bytes, mime, ext };
  }
}

/** Normalised [cx, cy, w, h] (0..1), as SAM-3 returns its boxes. */
export type NormBox = [number, number, number, number];

/** How much bigger than the detected box the blurred area is (hair, plate frame, a loose box). */
const PAD = 0.25;

/**
 * Blurs every box, irreversibly: the region is shrunk to a few pixels, scaled back and blurred.
 * Returns a JPEG. No boxes ⇒ the photo is re-encoded unchanged (still a clean JPEG).
 */
export async function blurBoxes(bytes: Uint8Array, boxes: NormBox[]): Promise<Uint8Array> {
  const meta = await sharp(bytes).metadata();
  const W = meta.width;
  const H = meta.height;
  if (!W || !H) throw new Error('unreadable image');

  const overlays: OverlayOptions[] = [];
  for (const [cx, cy, bw, bh] of boxes) {
    if (![cx, cy, bw, bh].every(Number.isFinite) || bw <= 0 || bh <= 0) continue;
    const w = bw * (1 + PAD) * W;
    const h = bh * (1 + PAD) * H;
    const left = Math.max(0, Math.floor(cx * W - w / 2));
    const top = Math.max(0, Math.floor(cy * H - h / 2));
    const width = Math.min(W - left, Math.ceil(w));
    const height = Math.min(H - top, Math.ceil(h));
    if (width < 2 || height < 2) continue;

    // About 6 blocks across the short side, then a soft blur so it reads as "blurred", not as a mosaic.
    const block = Math.max(1, Math.round(Math.min(width, height) / 6));
    const tiny = await sharp(bytes)
      .extract({ left, top, width, height })
      .resize(Math.max(1, Math.round(width / block)), Math.max(1, Math.round(height / block)), { kernel: 'cubic' })
      .toBuffer();
    const region = await sharp(tiny)
      .resize(width, height, { kernel: 'cubic' })
      .blur(Math.max(2, block / 2))
      .toBuffer();
    overlays.push({ input: region, left, top });
  }

  const out = await sharp(bytes).composite(overlays).jpeg({ quality: 85 }).toBuffer();
  return new Uint8Array(out);
}
