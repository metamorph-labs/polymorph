/**
 * The harness barrel. It does not export the pages.
 *
 * `HomePage`, `TokensPage` and `MoodboardPage` are route-split. `App` loads them by dynamic
 * import. Re-exporting them here would bundle the pages and the members they use into every
 * static importer of this barrel, including Relay, which imports `navigate` and
 * `useThemeAttributes` from it. The barrel exports only the toolbar, the router and the attribute
 * subscription.
 */
export { HarnessLink } from './HarnessLink'
export { navigate, useRoute } from './router'
export { Toolbar } from './Toolbar'
export { useThemeAttributes } from './useThemeAttributes'
