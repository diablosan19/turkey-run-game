// A small seeded random number generator (mulberry32): the same seed gives the
// same run, which is what makes the screenshot scenes repeatable frame for frame.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic pseudo-random value in [0,1) from an integer index: scenery that
 *  never moves between runs, without spending the world's random stream. */
export function hash01(index) {
  let t = Math.imul(index | 0, 2654435761) >>> 0;
  t ^= t >>> 13;
  t = Math.imul(t, 2246822519) >>> 0;
  t ^= t >>> 16;
  return t / 4294967296;
}

/** Linear interpolation between two hex colours, t in [0,1]. */
export function lerpColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const mix = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${mix[0]},${mix[1]},${mix[2]})`;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
