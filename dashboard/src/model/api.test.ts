import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { API_PATHS } from './api.ts';

describe('API_PATHS', () => {
  it('names the stylesheet that index.html links', () => {
    const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
    expect(html).toContain(`<link rel="stylesheet" href="${API_PATHS.userCss}" />`);
  });
});
