// English text for counts and errors.

const RULES = new Intl.PluralRules('en');

/** Returns the word that goes with the count: the singular for one, the plural otherwise. */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return RULES.select(count) === 'one' ? singular : pluralForm;
}

/** Returns an error's message, or the thrown value as text when it is no Error. */
export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Returns the count followed by its noun, as in `1 step` or `3 steps`. */
export function counted(count: number, singular: string, pluralForm?: string): string {
  return `${count} ${plural(count, singular, pluralForm)}`;
}
