// A tag's hue comes from a fixed hash of its name, so a tag has the same color
// in every scan and on every machine (ui.md, "Tag colors").

import type { CSSProperties } from 'react';

import type { Tag } from '../model/task.ts';

// The custom property that holds a tag chip's hue (ui.md, "Customizing the look").
const HUE = '--tag-hue';

declare module 'react' {
  interface CSSProperties {
    [HUE]?: number;
  }
}

const HUES = 360;

/** Returns the tag's hue in degrees, from 0 to 359. */
export function tagHue(tag: Tag): number {
  return hash(tag) % HUES;
}

/** Returns the style that gives a tag chip its hue. */
export function tagStyle(tag: Tag): CSSProperties {
  return { [HUE]: tagHue(tag) };
}

// FNV-1a over the UTF-16 code units.
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}
