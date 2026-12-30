// How a card moves while it's carried: it trails the pointer a little, and swings around the spot it's held by.

export interface Spring {
  at: number;
  /** Units a second. */
  speed: number;
}
export interface Carried {
  x: Spring;
  y: Spring;
  /** Degrees, clockwise. */
  angle: Spring;
}
/** Where the card is held, from -1 at its left or top edge to 1 at its right or bottom edge. */
export interface Grip {
  x: number;
  y: number;
}

export const MAX_TILT = 16;
const STEP = 1 / 240;
/** After a pause, such as a hidden tab, it carries on from where it was and doesn't leap. */
const LONGEST = 1 / 20;
const TILT_BY_SPEED = 0.017;
const HANG = 1.6;

export const still = (x = 0, y = 0): Carried => ({ x: { at: x, speed: 0 }, y: { at: y, speed: 0 }, angle: { at: 0, speed: 0 } });

/** `pull` is how quickly it gets there. Below 1, `calm` lets it swing past and come back. */
const pullTo = (spring: Spring, to: number, pull: number, calm: number) => {
  spring.speed += ((to - spring.at) * pull * pull - 2 * calm * pull * spring.speed) * STEP;
  spring.at += spring.speed * STEP;
};

/** The tilt a card leans toward. Its weight lags behind the hand, and gravity makes the far side hang. */
export function leanOf(grip: Grip, speedX: number, speedY: number): number {
  const lag = (grip.x * speedY - grip.y * speedX) * TILT_BY_SPEED;
  return MAX_TILT * Math.tanh((lag - grip.x * HANG) / MAX_TILT);
}

/** Moves the card on by `seconds`. With no grip it's been let go, so it settles flat in its place. */
export function carry(card: Carried, to: { x: number; y: number }, grip: Grip | null, seconds: number): void {
  for (let left = Math.min(seconds, LONGEST); left > 0; left -= STEP) {
    const [pull, calm] = grip ? [34, 0.85] : [20, 0.72];
    pullTo(card.x, to.x, pull, calm);
    pullTo(card.y, to.y, pull, calm);
    pullTo(card.angle, grip ? leanOf(grip, card.x.speed, card.y.speed) : 0, 15, grip ? 0.42 : 0.5);
  }
}

export const isSettled = (card: Carried, to: { x: number; y: number }) =>
  Math.hypot(card.x.at - to.x, card.y.at - to.y) < 0.4 && Math.hypot(card.x.speed, card.y.speed) < 8 && Math.abs(card.angle.at) < 0.1 && Math.abs(card.angle.speed) < 2;
