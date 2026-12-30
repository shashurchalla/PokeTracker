const MAX_FILE = 20_000_000;
const MAX_PIXELS = 50_000_000;
const SIZE = 512;

const starts = (bytes: Uint8Array, text: string, at = 0) => Array.from(text).every((c, i) => bytes[at + i] === c.charCodeAt(0));

/** Looks at what's in the file, because its name and type can say anything. */
function isPicture(bytes: Uint8Array): boolean {
  return (
    starts(bytes, '\x89PNG\r\n\x1a\n') ||
    starts(bytes, '\xff\xd8\xff') ||
    starts(bytes, 'GIF8') ||
    (starts(bytes, 'RIFF') && starts(bytes, 'WEBP', 8))
  );
}

const draw = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));

/**
 * Redraws a picture as a new, small one, so nothing else that was in the file is kept.
 * Throws an error written for players when it can't be used.
 */
export async function importPicture(file: File): Promise<Blob> {
  if (file.size > MAX_FILE) throw new Error('That picture is too large. Pick one under 20 MB.');
  if (!isPicture(new Uint8Array(await file.slice(0, 16).arrayBuffer()))) {
    throw new Error("That file isn't a picture the app can use. Try a JPG, PNG, GIF or WebP.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("That picture couldn't be opened. It may be damaged."));
      image.src = url;
    });
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height || width * height > MAX_PIXELS) throw new Error('That picture is too large. Try a smaller one.');
    const scale = Math.min(1, SIZE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    let picture = await draw(canvas, 'image/webp');
    // Safari can't write WebP and gives a PNG instead, which can be much larger.
    if (picture?.type !== 'image/webp') picture = await draw(canvas, 'image/jpeg');
    if (!picture) throw new Error("That picture couldn't be used. Try another.");
    return picture;
  } finally {
    URL.revokeObjectURL(url);
  }
}
