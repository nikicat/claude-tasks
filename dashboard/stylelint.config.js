// Bans raw colors and units everywhere but tokens.css (docs/design/dashboard/fr-dp.md, rule R2).
const rules = {
  'color-no-hex': true,
  'color-named': 'never',
  'function-disallowed-list': ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color', 'color-mix', 'light-dark'],
  // The units that are not visual values (fr-dp.md, R2).
  'unit-allowed-list': ['%', 'fr', 'ch', 'vh', 'vw', 'dvh', 'turn'],
};

export default {
  rules,
  overrides: [{ files: ['src/web/styles/tokens.css'], rules: Object.fromEntries(Object.keys(rules).map((rule) => [rule, null])) }],
};
