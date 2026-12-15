// Turns uploaded or downloaded pictures into small, self-contained data URLs,
// so quizzes work offline, survive broken links, export to one file, and fit
// in localStorage and in game messages.

/** Longest side, in pixels, after resizing. */
export const MAX_IMAGE_DIMENSION = 800;
/** Target size of the resulting data URL (characters ≈ bytes). */
export const TARGET_DATA_URL_LENGTH = 110_000;
const QUALITY_STEPS = [0.82, 0.72, 0.62, 0.52];
const MIN_DIMENSION = 240;
/** Refuse absurd uploads before decoding them. */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export class ImageError extends Error {
  override name = 'ImageError';
}

export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

async function decode(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob);
    } catch {
      // fall through to <img> (e.g. older Safari with some formats)
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

let webpSupport: boolean | null = null;
function supportsWebp(): boolean {
  if (webpSupport === null) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    webpSupport = canvas.toDataURL('image/webp').startsWith('data:image/webp');
  }
  return webpSupport;
}

/** Resizes and re-encodes an image (WebP where supported, else JPEG) until it fits the size budget. */
export async function compressImage(blob: Blob): Promise<string> {
  if (!blob.type.startsWith('image/')) throw new ImageError('That file is not an image.');
  if (blob.size > MAX_UPLOAD_BYTES) throw new ImageError('That image is too large (max 25 MB).');

  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await decode(blob);
  } catch {
    throw new ImageError("Couldn't read that image. Try a JPG, PNG or WebP file.");
  }

  try {
    const type = supportsWebp() ? 'image/webp' : 'image/jpeg';
    let max = MAX_IMAGE_DIMENSION;
    let best = '';
    while (max >= MIN_DIMENSION) {
      const { width, height } = fitWithin(source.width, source.height, max);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new ImageError('Your browser could not process the image.');
      // JPEG has no transparency: paint a white background first.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(source, 0, 0, width, height);
      for (const quality of QUALITY_STEPS) {
        best = canvas.toDataURL(type, quality);
        if (best.length <= TARGET_DATA_URL_LENGTH) return best;
      }
      max = Math.round(max * 0.75);
    }
    return best;
  } finally {
    if ('close' in source) source.close();
  }
}

/**
 * Downloads a remote image and compresses it. Throws if the host doesn't allow
 * cross-origin downloads (CORS) or the request fails.
 */
export async function downloadImage(url: string, signal?: AbortSignal): Promise<string> {
  const response = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', ...(signal ? { signal } : {}) });
  if (!response.ok) throw new ImageError(`Download failed (${response.status}).`);
  return compressImage(await response.blob());
}
