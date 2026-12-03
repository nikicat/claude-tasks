// The paths the server answers outside the web app's own files
// (docs/design/dashboard/pv.md, "Frontend stack"). index.html spells `userCss`
// itself, and a test checks it.

export const API_PATHS = { snapshot: '/api/snapshot', userCss: '/user.css' } as const;
