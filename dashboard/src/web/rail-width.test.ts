// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { clampWidth, RAIL_TOKENS, railBounds, railStyle, RailWidth, storedRailWidth } from './rail-width.ts';
import { Stored } from './stored.ts';

const styleOf = (tokens: Record<string, string>) => ({ getPropertyValue: (name: string) => tokens[name] ?? '' }) as CSSStyleDeclaration;
const px = (n: number) => RailWidth.parse(n);

describe('railBounds', () => {
  it('reads the tokens in pixels', () => {
    const style = styleOf({ '--size-rail': ' 232px', '--size-rail-min': '180px', '--size-rail-max': '480.5px' });
    expect(railBounds(style)).toEqual({ min: 180, max: 480.5, preset: 232 });
  });

  it('is null when a token is missing or no pixel length', () => {
    expect(railBounds(styleOf({ '--size-rail': '232px', '--size-rail-min': '180px' }))).toBeNull();
    expect(railBounds(styleOf({ '--size-rail': '15rem', '--size-rail-min': '180px', '--size-rail-max': '480px' }))).toBeNull();
  });

  it('is null when a token is no width', () => {
    expect(railBounds(styleOf({ '--size-rail': '232px', '--size-rail-min': '0px', '--size-rail-max': '480px' }))).toBeNull();
  });

  it('reads tokens that tokens.css registers as lengths', () => {
    const css = readFileSync(join(import.meta.dirname, 'styles/tokens.css'), 'utf8');
    for (const name of Object.values(RAIL_TOKENS)) {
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

describe('railStyle', () => {
  it('sets the chosen width, and nothing for the default', () => {
    expect(railStyle(px(300))).toEqual({ '--rail-width-chosen': '300px' });
    expect(railStyle(null)).toBeUndefined();
  });
});

describe('stored width', () => {
  afterEach(() => localStorage.clear());

  it('ignores a stored value that is no width', () => {
    storedRailWidth.set(px(300));
    expect(storedRailWidth.get()).toBe(300);
    const raw = new Stored('rail-width', z.string());
    raw.set('wide');
    expect(storedRailWidth.get()).toBeNull();
    raw.set('0');
    expect(storedRailWidth.get()).toBeNull();
  });

  it('round-trips a width', () => {
    storedRailWidth.set(px(300));
    expect(storedRailWidth.get()).toBe(300);
  });
});
