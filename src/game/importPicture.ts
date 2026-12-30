import { pictureInfo } from '../data/pictureInfo';
import { LIMITS, StoreError } from '../data/store';

const DAMAGED = "That picture couldn't be opened. It may be damaged.";

/** Browsers open a picture that was cut short as a blank one, so look for its end. */
function isWhole(bytes: Uint8Array, type: string): boolean {
  if (type === 'image/jpeg') {
    for (let at = bytes.length - 2; at > 2; at--) if (bytes[at] === 0xff && bytes[at + 1] === 0xd9) return true;
    return false;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let hasData = false;
  // Each part of a PNG is its length, its name, what's in it and a checksum.
  for (let at = 8; at + 12 <= bytes.length; at += view.getUint32(at) + 12) {
    const name = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (name === 'IDAT') hasData = true;
    if (name === 'IEND') return hasData;
  }
  return false;
}

/** Lets only a PNG or JPEG through, before any of it is opened. Throws an error written for players. */
export async function readPicture(file: File): Promise<Blob> {
  if (file.size > LIMITS.pictureFileBytes) throw new StoreError('invalid', 'That picture is too large. Pick one up to 10 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const info = pictureInfo(bytes);
  if (!['image/png', 'image/jpeg'].includes(file.type) || !info || info.type === 'image/webp') {
    throw new StoreError('invalid', "That file can't be used. Pick a PNG or JPEG picture.");
  }
  // A small file can open into a picture big enough to freeze the device.
  if (info.width * info.height > LIMITS.picturePixels) throw new StoreError('invalid', 'That picture is too large. Try a smaller one.');
  if (!isWhole(bytes, info.type)) throw new StoreError('invalid', DAMAGED);
  return new Blob([bytes], { type: info.type });
}

const draw = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));

/**
 * Redraws a picture as a new, small one, so nothing else that was in the file is kept.
 * Throws an error written for players when it can't be used.
 */
export async function importPicture(file: File): Promise<Blob> {
  const url = URL.createObjectURL(await readPicture(file));
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new StoreError('invalid', DAMAGED);
    });
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height) throw new StoreError('invalid', DAMAGED);
    const scale = Math.min(1, LIMITS.thumbnailSide / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    let picture = await draw(canvas, 'image/webp');
    // Safari can't write WebP and gives a PNG instead, which can be much larger.
    if (picture?.type !== 'image/webp') picture = await draw(canvas, 'image/jpeg');
    if (!picture) throw new StoreError('invalid', "That picture couldn't be used. Try another.");
    return picture;
  } finally {
    URL.revokeObjectURL(url);
  }
}
