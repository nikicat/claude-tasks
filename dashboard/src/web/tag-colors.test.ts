import { describe, expect, it } from 'vitest';

import { Tag } from '../model/task.ts';
import { tagHue } from './tag-colors.ts';

const hueOf = (name: string) => tagHue(Tag.parse(name));

describe('tag hue', () => {
  it('is a whole hue in degrees, from 0 to 359', () => {
    for (const name of ['a', 'backend', 'release-2026', 'ünïcode']) expect(hueOf(name)).toSatisfy((h: number) => Number.isInteger(h) && h >= 0 && h < 360);
  });

  it('spreads names over the hue circle', () => {
    const hues = new Set(Array.from({ length: 50 }, (_, i) => hueOf(`tag-${i}`)));
    expect(hues.size).toBeGreaterThan(40);
  });

  it('is fixed, so a tag looks the same on every machine', () => {
    expect([hueOf('backend'), hueOf('grafana')]).toMatchInlineSnapshot(`
      [
        31,
        211,
      ]
    `);
  });
});
