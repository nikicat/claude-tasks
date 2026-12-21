/** Returns the first capture group of every match of `pattern`, a global regex, in `text`. */
export const captures = (text: string, pattern: RegExp): string[] =>
  [...text.matchAll(pattern)].map(([, capture = '']) => capture);
