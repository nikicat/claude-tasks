// Applies the stored theme before first paint (fr-dp.md, DP7.3). The key and
// its values are theme.ts's.
try {
  const theme = localStorage.getItem('claude-tasks:theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
} catch {}
