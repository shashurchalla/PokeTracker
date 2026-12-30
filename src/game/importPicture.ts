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

/** Every thumbnail is this size, whatever was picked. The shape is that of the picture on a run's card. */
export const THUMBNAIL = { width: 400, height: 500 };

/** The largest part of a picture, around its middle, that has a thumbnail's shape. */
export function cropOf(width: number, height: number): { x: number; y: number; width: number; height: number } {
  const shape = THUMBNAIL.width / THUMBNAIL.height;
  const cut = width / height > shape ? { width: height * shape, height } : { width, height: width / shape };
  return { x: (width - cut.width) / 2, y: (height - cut.height) / 2, ...cut };
}

const draw = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));

/**
 * Cuts a picture to a thumbnail's shape and redraws it as a new, small one, so nothing else that was in the file is kept.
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
    const canvas = document.createElement('canvas');
    canvas.width = THUMBNAIL.width;
    canvas.height = THUMBNAIL.height;
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    const cut = cropOf(width, height);
    context.drawImage(image, cut.x, cut.y, cut.width, cut.height, 0, 0, canvas.width, canvas.height);
    let picture = await draw(canvas, 'image/webp');
    // Safari can't write WebP and gives a PNG instead, which can be much larger.
    if (picture?.type !== 'image/webp') picture = await draw(canvas, 'image/jpeg');
    if (!picture) throw new StoreError('invalid', "That picture couldn't be used. Try another.");
    return picture;
  } finally {
    URL.revokeObjectURL(url);
  }
}
