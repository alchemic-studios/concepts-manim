import { bezierScalar, clamp } from "./math";

export type RateFunc = (t: number) => number;

/**
 * Ported directly from `manimlib/utils/rate_functions.py`.
 */

export const linear: RateFunc = (t) => t;

export const smooth: RateFunc = (t) => {
  const s = 1 - t;
  return t ** 3 * (10 * s * s + 5 * s * t + t * t);
};

export const rushInto: RateFunc = (t) => 2 * smooth(0.5 * t);

export const rushFrom: RateFunc = (t) => 2 * smooth(0.5 * (t + 1)) - 1;

export const slowInto: RateFunc = (t) =>
  Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t)));

export const doubleSmooth: RateFunc = (t) =>
  t < 0.5 ? 0.5 * smooth(2 * t) : 0.5 * (1 + smooth(2 * t - 1));

export const thereAndBack: RateFunc = (t) => {
  const newT = t < 0.5 ? 2 * t : 2 * (1 - t);
  return smooth(newT);
};

export function thereAndBackWithPause(pauseRatio = 1 / 3): RateFunc {
  const a = 2 / (1 - pauseRatio);
  return (t) => {
    if (t < 0.5 - pauseRatio / 2) return smooth(a * t);
    if (t < 0.5 + pauseRatio / 2) return 1;
    return smooth(a - a * t);
  };
}

export function runningStart(pullFactor = -0.5): RateFunc {
  return (t) => bezierScalar([0, 0, pullFactor, pullFactor, 1, 1, 1], t);
}

export function overshoot(pullFactor = 1.5): RateFunc {
  return (t) => bezierScalar([0, 0, pullFactor, pullFactor, 1, 1], t);
}

export function notQuiteThere(
  func: RateFunc = smooth,
  proportion = 0.7,
): RateFunc {
  return (t) => proportion * func(t);
}

export function wiggle(wiggles = 2): RateFunc {
  return (t) => thereAndBack(t) * Math.sin(wiggles * Math.PI * t);
}

export function squishRateFunc(
  func: RateFunc,
  a = 0.4,
  b = 0.6,
): RateFunc {
  return (t) => {
    if (a === b) return a;
    if (t < a) return func(0);
    if (t > b) return func(1);
    return func(clamp((t - a) / (b - a), 0, 1));
  };
}

export const lingering: RateFunc = squishRateFunc(linear, 0, 0.8);

export function exponentialDecay(halfLife = 0.1): RateFunc {
  return (t) => 1 - Math.exp(-t / halfLife);
}

// Snake-case aliases for 3b1b/manim parity
export const rush_into = rushInto;
export const rush_from = rushFrom;
export const slow_into = slowInto;
export const double_smooth = doubleSmooth;
export const there_and_back = thereAndBack;
export const there_and_back_with_pause = thereAndBackWithPause;
export const running_start = runningStart;
export const not_quite_there = notQuiteThere;
export const squish_rate_func = squishRateFunc;
export const exponential_decay = exponentialDecay;
