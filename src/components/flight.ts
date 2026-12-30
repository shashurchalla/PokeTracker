// How a cartridge moves from the shelf into the handheld. Each step is played after the one before.
type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

export const TIMES = { eject: 280, arrive: 580, drop: 300, squash: 400, wait: 1150 };
/** How far above the slot it hangs before it drops. */
const HANG = 34;

export const eject = (): Keyframe[] => [{ transform: 'none' }, { transform: 'translateY(9px)', offset: 0.3, easing: 'ease-in' }, { transform: 'translateY(-290px)' }];

/** Dips, lifts on an arc and hangs over the slot. `shows` is how much of a cartridge stands out of the slot. */
export function arrive(from: Box, to: Box, shows: number): Keyframe[] {
  const x = from.left - to.left;
  const y = from.top - to.top;
  const size = to.width > 0 ? from.width / to.width : 1;
  const up = Math.min(y, 0) - 70;
  // From above the slot it slides in, and what's below the slot's edge is hidden all the way.
  const behind = Math.max(0, to.height - shows - HANG);
  const whole = 'inset(-20px -20px -20px -20px)';
  return [
    { transform: `translate(${x}px, ${y}px) scale(${size})`, clipPath: whole },
    { transform: `translate(${x}px, ${y + 11}px) scale(${size})`, offset: 0.14, easing: 'ease-in-out', clipPath: whole },
    { transform: `translate(${x * 0.48}px, ${y * 0.3 + up * 0.6}px) scale(${(1 + size) / 2}) rotate(7deg)`, offset: 0.52, easing: 'ease-out', clipPath: whole },
    { transform: `translate(0px, -${behind + HANG}px) scale(1)`, offset: 0.8, easing: 'ease-in', clipPath: 'inset(-20px -20px 0px -20px)' },
    { transform: `translate(0px, -${HANG}px) scale(1)`, clipPath: `inset(-20px -20px ${behind}px -20px)` },
  ];
}

export const drop = (): Keyframe[] => [
  { transform: `translateY(-${HANG}px)` },
  { transform: 'translateY(-44px)', offset: 0.35, easing: 'cubic-bezier(.7, 0, 1, .6)' },
  { transform: 'translateY(8px)', offset: 0.8 },
  { transform: 'none' },
];

export const squash = (): Keyframe[] => [
  { transform: 'none' },
  { transform: 'scale(1.022, .968)', offset: 0.22 },
  { transform: 'scale(.993, 1.01)', offset: 0.55 },
  { transform: 'none' },
];

/** A copy of a cartridge that only the eye can use. */
export function copyOf(cartridge: HTMLElement, to: Box): HTMLElement {
  const copy = document.createElement('div');
  copy.className = 'flying';
  copy.inert = true;
  copy.ariaHidden = 'true';
  copy.append(cartridge.cloneNode(true));
  for (const part of copy.querySelectorAll('[id]')) part.removeAttribute('id');
  // A copied drawing starts empty.
  const drawings = cartridge.querySelectorAll('canvas');
  copy.querySelectorAll('canvas').forEach((canvas, i) => drawings[i]!.width && canvas.getContext('2d')?.drawImage(drawings[i]!, 0, 0));
  Object.assign(copy.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px` });
  return copy;
}
