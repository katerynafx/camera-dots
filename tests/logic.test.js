import { describe, expect, it } from 'vitest';
import { mapPoint, visibleFraction } from '../src/sim/grid.js';
import { asciiChar, dotRadius } from '../src/render/dots.js';
import { rootFreq, scaleFreq } from '../src/audio/music.js';

const frame = { camZoom: 1, camX: 0, camY: 0, mirror: false };

describe('framing', () => {
  it('cover fit crops the longer side', () => {
    expect(visibleFraction(16 / 9, 16 / 9)).toEqual({ sw: 1, sh: 1 });
    expect(visibleFraction(16 / 9, 9 / 16).sh).toBe(1);
    expect(visibleFraction(16 / 9, 9 / 16).sw).toBeCloseTo(0.316, 3);
  });

  it('maps the screen centre to the picture centre, mirrored or not', () => {
    expect(mapPoint(0.5, 0.5, frame, 1, 1)).toEqual([0.5, 0.5]);
    expect(mapPoint(0.25, 0.5, { ...frame, mirror: true }, 1, 1)[0]).toBeCloseTo(0.75);
  });

  it('zoomed out: outside the picture is empty, below it the bottom row continues', () => {
    const z = { ...frame, camZoom: 0.5 };
    expect(mapPoint(0.1, 0.5, z, 1, 1)[0]).toBe(-1);
    expect(mapPoint(0.5, 0.1, z, 1, 1)[0]).toBe(-1);
    expect(mapPoint(0.5, 0.95, z, 1, 1)).toEqual([0.5, 1]);
  });
});

describe('dots', () => {
  const p = { threshold: 0.5, showAll: false, contrast: 1, invert: false };
  it('no person, no dot; dark = big unless inverted', () => {
    expect(dotRadius(0.2, 0, p, 10)).toBe(0);
    expect(dotRadius(1, 0, p, 10)).toBe(10);
    expect(dotRadius(1, 1, p, 10)).toBe(0);
    expect(dotRadius(1, 1, { ...p, invert: true }, 10)).toBe(10);
  });

  it('ascii: small dots are light characters, full dots the densest', () => {
    const chars = [...' .:#@'];
    expect(asciiChar(chars, 0, 10)).toBe(' ');
    expect(asciiChar(chars, 10, 10)).toBe('@');
    expect(asciiChar(chars, 50, 10)).toBe('@');
  });
});

describe('music', () => {
  it('A4 is 440 Hz and the scale spans 3 octaves', () => {
    expect(rootFreq('A', 4)).toBeCloseTo(440);
    const low = scaleFreq('lydian', 'C', 0),
      high = scaleFreq('lydian', 'C', 1);
    expect(low).toBeCloseTo(rootFreq('C', 3));
    expect(high / low).toBeGreaterThan(3.5);
  });
});
