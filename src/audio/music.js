import { ROOTS, SCALES } from '../config/constants.js';

/** Frequency of the root note in an octave (A4 = 440 Hz). */
export function rootFreq(root, octave) {
  return 440 * Math.pow(2, (ROOTS[root] - 9) / 12 + (octave - 4));
}

/** t: 0 (bottom of the screen) .. 1 (top) -> a note of the scale, across 3 octaves. */
export function scaleFreq(scale, root, t, baseOctave = 3) {
  const sc = SCALES[scale],
    steps = sc.length * 3;
  const idx = Math.max(0, Math.min(steps - 1, Math.round(t * (steps - 1))));
  const semis = sc[idx % sc.length] + 12 * Math.floor(idx / sc.length);
  return rootFreq(root, baseOctave) * Math.pow(2, semis / 12);
}
