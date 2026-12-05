// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { clampWidth, PANE, PanelWidth, RAIL, shownWidth } from './panel-width.ts';
import { Stored } from './stored.ts';

const styleOf = (tokens: Record<string, string>) => ({ getPropertyValue: (name: string) => tokens[name] ?? '' }) as CSSStyleDeclaration;
const px = (n: number) => PanelWidth.parse(n);

describe('Panel.bounds', () => {
  it('reads the tokens in pixels', () => {
    const style = styleOf({ '--size-rail': ' 232px', '--size-rail-min': '180px', '--size-rail-max': '480.5px' });
    expect(RAIL.bounds(style)).toEqual({ min: 180, max: 480.5, preset: 232 });
  });

  it('is null when a token is missing or no pixel length', () => {
    expect(RAIL.bounds(styleOf({ '--size-rail': '232px', '--size-rail-min': '180px' }))).toBeNull();
    expect(RAIL.bounds(styleOf({ '--size-rail': '15rem', '--size-rail-min': '180px', '--size-rail-max': '480px' }))).toBeNull();
  });

  it('is null when a token is no width', () => {
    expect(RAIL.bounds(styleOf({ '--size-rail': '232px', '--size-rail-min': '0px', '--size-rail-max': '480px' }))).toBeNull();
  });

  it('reads tokens that tokens.css registers as lengths', () => {
    const css = readFileSync(join(import.meta.dirname, 'styles/tokens.css'), 'utf8');
    for (const name of [...Object.values(RAIL.tokens), ...Object.values(PANE.tokens)]) {
      expect(css).toMatch(new RegExp(`@property ${name} \\{\\s*syntax: '<length>'`));
    }
  });
});

describe('clampWidth', () => {
  const bounds = { min: px(180), max: px(480), preset: px(232) };

  it('keeps a width inside the bounds', () => {
    expect(clampWidth(300, bounds)).toBe(300);
  });

  it('moves a width outside the bounds to the nearest limit', () => {
    expect(clampWidth(20, bounds)).toBe(180);
    expect(clampWidth(900, bounds)).toBe(480);
  });

  it('keeps the minimum when it is above the maximum, as CSS clamp() does', () => {
    expect(clampWidth(300, { min: px(400), max: px(200), preset: px(232) })).toBe(400);
  });
});

describe('shownWidth', () => {
  const bounds = { min: px(180), max: px(480), preset: px(232) };

  it('clamps the chosen width', () => {
    expect(shownWidth(px(300), bounds)).toBe(300);
    expect(shownWidth(px(900), bounds)).toBe(480);
  });

  it('gives the preset, clamped, when no width is chosen', () => {
    expect(shownWidth(null, bounds)).toBe(232);
    expect(shownWidth(null, { min: px(300), max: px(480), preset: px(232) })).toBe(300);
  });
});

describe('Panel.style', () => {
  it('sets the chosen width, and nothing for the default', () => {
    expect(RAIL.style(px(300))).toEqual({ '--rail-width-chosen': '300px' });
    expect(PANE.style(px(500))).toEqual({ '--pane-width-chosen': '500px' });
    expect(RAIL.style(null)).toEqual({});
  });
});

describe('stored width', () => {
  afterEach(() => localStorage.clear());

  it('ignores a stored value that is no width', () => {
    RAIL.stored.set(px(300));
    expect(RAIL.stored.get()).toBe(300);
    const raw = new Stored('rail-width', z.string());
    raw.set('wide');
    expect(RAIL.stored.get()).toBeNull();
    raw.set('0');
    expect(RAIL.stored.get()).toBeNull();
  });

  it('round-trips a width', () => {
    RAIL.stored.set(px(300));
    expect(RAIL.stored.get()).toBe(300);
  });

  it('keeps each panel apart', () => {
    RAIL.stored.set(px(300));
    PANE.stored.set(px(500));
    expect([RAIL.stored.get(), PANE.stored.get()]).toEqual([300, 500]);
  });
});
