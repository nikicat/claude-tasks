// The rail's width is a per-browser preference, like the theme (fr-dp.md, rule R3; ui.md, "Layout").

import type { CSSProperties } from 'react';
import { z } from 'zod';

import { Stored } from './stored.ts';

// A width in CSS pixels.
export const RailWidth = z.number().positive().brand<'RailWidth'>();
export type RailWidth = z.infer<typeof RailWidth>;

// A chosen width, or null when the rail has the default width (`--size-rail`).
export type RailPreference = RailWidth | null;

// The custom property that holds the chosen width (ui.md, "Customizing the look").
const CHOSEN = '--rail-width-chosen';

declare module 'react' {
  interface CSSProperties {
    [CHOSEN]?: `${number}px`;
  }
}

// The tokens are registered as lengths (tokens.css), so their computed value is in pixels.
const CssPixels = z.string().trim().regex(/^\d+(\.\d+)?px$/).transform(Number.parseFloat).pipe(RailWidth);

export const RailBounds = z.object({ min: CssPixels, max: CssPixels, preset: CssPixels });
export type RailBounds = z.output<typeof RailBounds>;

// The tokens that give the rail its default width and its limits.
export const RAIL_TOKENS = { preset: '--size-rail', min: '--size-rail-min', max: '--size-rail-max' } as const satisfies Record<keyof RailBounds, string>;

/**
 * Returns the bounds that the computed style gives, or null when a token is not a
 * positive length in pixels.
 */
export function railBounds(style: CSSStyleDeclaration): RailBounds | null {
  const tokens = Object.entries(RAIL_TOKENS).map(([field, name]) => [field, style.getPropertyValue(name)]);
  return RailBounds.safeParse(Object.fromEntries(tokens)).data ?? null;
}

/**
 * Returns the width moved into the bounds. It matches the `--rail-width` clamp
 * in app.css, so the minimum wins when it is above the maximum.
 */
export function clampWidth(width: number, { min, max }: RailBounds): RailWidth {
  return RailWidth.parse(Math.max(min, Math.min(max, width)));
}

/** Returns the style that gives the rail its chosen width, or none for the default width. */
export function railStyle(preference: RailPreference): CSSProperties | undefined {
  return preference === null ? undefined : { [CHOSEN]: `${preference}px` };
}

// The chosen width, kept for the next visit.
export const storedRailWidth = new Stored('rail-width', z.codec(z.string(), RailWidth, { decode: Number, encode: String }));
