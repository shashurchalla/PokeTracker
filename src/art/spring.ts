/** Something with weight: it heads for `to`, and with little damping it goes past and comes back. */
export interface Weight {
  at: number;
  speed: number;
  to: number;
  step: (seconds: number) => void;
  /** Puts it somewhere at once. */
  jump: (to: number) => void;
}

const STEP = 1 / 240;
/** After a pause it carries on from where it was and doesn't leap. */
const LONGEST = 1 / 10;

export const spring = (at: number, stiffness: number, damping: number): Weight => ({
  at,
  speed: 0,
  to: at,
  step(seconds) {
    if (!(seconds > 0)) return;
    for (let left = Math.min(seconds, LONGEST); left > 0; left -= STEP) {
      this.speed += ((this.to - this.at) * stiffness - this.speed * damping) * STEP;
      this.at += this.speed * STEP;
    }
  },
  jump(to) {
    this.at = this.to = to;
    this.speed = 0;
  },
});
