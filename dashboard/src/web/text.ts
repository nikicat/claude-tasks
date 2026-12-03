// English text for counts.

const RULES = new Intl.PluralRules('en');

/** Returns the word that goes with the count: the singular for one, the plural otherwise. */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return RULES.select(count) === 'one' ? singular : pluralForm;
}

/** Returns the count followed by its noun, as in `1 step` or `3 steps`. */
export function counted(count: number, singular: string, pluralForm?: string): string {
  return `${count} ${plural(count, singular, pluralForm)}`;
}
