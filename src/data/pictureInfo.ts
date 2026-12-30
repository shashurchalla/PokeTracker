export interface PictureInfo {
  type: 'image/png' | 'image/jpeg' | 'image/webp';
  width: number;
  height: number;
}

const says = (bytes: Uint8Array, at: number, text: string) => Array.from(text).every((c, i) => bytes[at + i] === c.charCodeAt(0));

/** What a picture is and how large it opens, read from its first bytes. A file's name and type can say anything. Null when it isn't one. */
export function pictureInfo(bytes: Uint8Array): PictureInfo | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    const found = readPng(bytes, view) ?? readJpeg(bytes, view) ?? readWebp(bytes, view);
    return found && found.width > 0 && found.height > 0 ? found : null;
  } catch {
    // The file ended before its size was given.
    return null;
  }
}

/** The same, but only when the bytes are that picture from start to end, with nothing cut off or added behind it. */
export function wholePicture(bytes: Uint8Array): PictureInfo | null {
  const info = pictureInfo(bytes);
  if (!info) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = { 'image/png': pngEnd, 'image/jpeg': jpegEnd, 'image/webp': webpEnd }[info.type];
  try {
    return end(bytes, view) === bytes.length ? info : null;
  } catch {
    return null;
  }
}

function pngEnd(bytes: Uint8Array, view: DataView): number {
  // Each part is its length, its name, what's in it and a checksum.
  let at = 8;
  while (!says(bytes, at + 4, 'IEND')) at += view.getUint32(at) + 12;
  return at + view.getUint32(at) + 12;
}

function jpegEnd(_: Uint8Array, view: DataView): number {
  let at = 2;
  for (;;) {
    if (view.getUint8(at) !== 0xff) return -1;
    while (view.getUint8(at) === 0xff) at++;
    const marker = view.getUint8(at++);
    if (marker === 0xd9) return at;
    const length = view.getUint16(at);
    if (length < 2) return -1;
    at += length;
    if (marker !== 0xda) continue;
    // The picture itself runs until a marker that isn't a stuffed byte or a restart.
    for (;;) {
      if (view.getUint8(at) !== 0xff) at++;
      else {
        const next = view.getUint8(at + 1);
        if (next === 0 || (next >= 0xd0 && next <= 0xd7)) at += 2;
        else break;
      }
    }
  }
}

const webpEnd = (_: Uint8Array, view: DataView) => view.getUint32(4, true) + 8;

function readPng(bytes: Uint8Array, view: DataView): PictureInfo | null {
  if (!says(bytes, 0, '\x89PNG\r\n\x1a\n') || view.getUint32(8) !== 13 || !says(bytes, 12, 'IHDR')) return null;
  return { type: 'image/png', width: view.getUint32(16), height: view.getUint32(20) };
}

function readJpeg(bytes: Uint8Array, view: DataView): PictureInfo | null {
  if (!says(bytes, 0, '\xff\xd8\xff')) return null;
  let at = 2;
  for (;;) {
    if (view.getUint8(at) !== 0xff) return null;
    while (view.getUint8(at) === 0xff) at++;
    const marker = view.getUint8(at++);
    const length = view.getUint16(at);
    // C0 to CF give the size, apart from three that mean something else.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { type: 'image/jpeg', width: view.getUint16(at + 5), height: view.getUint16(at + 3) };
    }
    if (length < 2 || marker === 0xda || marker === 0xd9) return null;
    at += length;
  }
}

function readWebp(bytes: Uint8Array, view: DataView): PictureInfo | null {
  if (!says(bytes, 0, 'RIFF') || !says(bytes, 8, 'WEBP')) return null;
  const type = 'image/webp';
  if (says(bytes, 12, 'VP8 ') && says(bytes, 23, '\x9d\x01\x2a')) {
    return { type, width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
  }
  if (says(bytes, 12, 'VP8L') && view.getUint8(20) === 0x2f) {
    const size = view.getUint32(21, true);
    return { type, width: (size & 0x3fff) + 1, height: ((size >>> 14) & 0x3fff) + 1 };
  }
  if (says(bytes, 12, 'VP8X')) {
    return { type, width: (view.getUint32(23, true) >>> 8) + 1, height: (view.getUint32(26, true) >>> 8) + 1 };
  }
  return null;
}
