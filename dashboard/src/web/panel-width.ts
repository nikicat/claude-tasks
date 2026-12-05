// The widths of the rail and the task pane are per-browser preferences, like the
// theme (fr-dp.md, rule R3; ui.md, "Layout").

import type { CSSProperties } from 'react';
import { z } from 'zod';

import { Stored } from './stored.ts';

// A width in CSS pixels.
export const PanelWidth = z.number().positive().brand<'PanelWidth'>();
export type PanelWidth = z.infer<typeof PanelWidth>;

// The width the user chose for a panel, or null when no width is chosen. With
// null, the panel has the width of its default-width token.
export type PanelPreference = PanelWidth | null;

// The custom properties that hold the chosen widths (ui.md, "Customizing the look").
type ChosenProperty = '--rail-width-chosen' | '--pane-width-chosen';

declare module 'react' {
  interface CSSProperties extends Partial<Record<ChosenProperty, `${number}px`>> {}
}

// The computed value of each size token is in pixels, because tokens.css registers the tokens as lengths.
const CssPixels = z.string().trim().regex(/^\d+(\.\d+)?px$/).transform(Number.parseFloat).pipe(PanelWidth);

export const PanelBounds = z.object({ min: CssPixels, max: CssPixels, preset: CssPixels });
export type PanelBounds = z.output<typeof PanelBounds>;

// The edge of a panel that carries its splitter. `start` is the left edge, and
// `end` is the right edge.
export type PanelEdge = 'start' | 'end';

/** A panel whose width the user sets with a splitter (ui.md, "Layout", the "Splitters" item). */
export class Panel {
  /** The tokens that give the panel its default width and its limits. */
  readonly tokens: Readonly<Record<keyof PanelBounds, string>>;
  readonly edge: PanelEdge;
  /** The panel's name in the `data-panel` attribute of its splitter, which the styling contract lists (ui.md, "Customizing the look"). */
  readonly name: 'rail' | 'pane';
  /** The accessible name of the panel's splitter. */
  readonly label: string;
  /** The chosen width, kept for the next visit. */
  readonly stored: Stored<PanelWidth>;
  readonly #chosen: ChosenProperty;

  constructor(options: {
    tokens: Record<keyof PanelBounds, string>;
    chosen: ChosenProperty;
    storedAs: string;
    edge: PanelEdge;
    name: Panel['name'];
    label: string;
  }) {
    this.tokens = options.tokens;
    this.edge = options.edge;
    this.name = options.name;
    this.label = options.label;
    this.#chosen = options.chosen;
    this.stored = new Stored(options.storedAs, z.codec(z.string(), PanelWidth, { decode: Number, encode: String }));
  }

  /**
   * Returns the bounds that the computed style gives, or null when a token is not a
   * positive length in pixels.
   */
  bounds(style: CSSStyleDeclaration): PanelBounds | null {
    const tokens = Object.entries(this.tokens).map(([field, name]) => [field, style.getPropertyValue(name)]);
    return PanelBounds.safeParse(Object.fromEntries(tokens)).data ?? null;
  }

  /**
   * Returns the style that sets the panel's chosen-width property (ui.md,
   * "Customizing the look"). The style is empty when no width is chosen.
   */
  style(preference: PanelPreference): CSSProperties {
    return preference === null ? {} : { [this.#chosen]: `${preference}px` };
  }

  /**
   * Returns how much the panel's width changes when its splitter moves the given
   * distance to the right, in CSS pixels. A move to the right widens a panel whose
   * splitter is on its `end` edge, and narrows a panel whose splitter is on its `start` edge.
   */
  widthChange(rightward: number): number {
    return this.edge === 'end' ? rightward : -rightward;
  }
}

export const RAIL = new Panel({
  tokens: { preset: '--size-rail', min: '--size-rail-min', max: '--size-rail-max' },
  chosen: '--rail-width-chosen',
  storedAs: 'rail-width',
  edge: 'end',
  name: 'rail',
  label: 'Resize projects and filters',
});

export const PANE = new Panel({
  tokens: { preset: '--size-pane', min: '--size-pane-min', max: '--size-pane-max' },
  chosen: '--pane-width-chosen',
  storedAs: 'pane-width',
  edge: 'start',
  name: 'pane',
  label: 'Resize selected task',
});

/**
 * Returns the given width limited to the bounds. When the minimum is above the
 * maximum, the minimum wins. This is how CSS `clamp()` behaves in `--rail-width`
 * and `--pane-width` in app.css, and the two must agree.
 */
export function clampWidth(width: number, { min, max }: PanelBounds): PanelWidth {
  return PanelWidth.parse(Math.max(min, Math.min(max, width)));
}

/**
 * Returns the width that the panel shows. It is the chosen width, or the default
 * width when none is chosen, limited to the bounds as clampWidth limits it.
 */
export function shownWidth(preference: PanelPreference, bounds: PanelBounds): PanelWidth {
  return clampWidth(preference ?? bounds.preset, bounds);
}
