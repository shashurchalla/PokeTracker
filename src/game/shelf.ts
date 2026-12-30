export type Way = 'left' | 'right' | 'up' | 'down';

/** Which cartridge a press of the pad lands on. Left and right go round the ends. -1 when there are none. */
export function nextOnShelf(from: number, way: Way, columns: number, count: number): number {
  if (count < 1) return -1;
  if (from < 0) return 0;
  if (way === 'left') return (from - 1 + count) % count;
  if (way === 'right') return (from + 1) % count;
  const row = Math.max(1, columns);
  if (way === 'up') return from - row >= 0 ? from - row : from;
  if (from + row < count) return from + row;
  // Down into a last row that isn't full.
  return Math.floor(from / row) < Math.floor((count - 1) / row) ? count - 1 : from;
}
