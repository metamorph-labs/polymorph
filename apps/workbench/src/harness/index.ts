/**
 * The harness barrel. It does not export the pages.
 *
 * `HomePage` is route-split. `App` loads it by dynamic import. Re-exporting it here would bundle
 * the page and the members it uses into every static importer of this barrel, including Relay,
 * which imports `navigate` and `useThemeAttributes` from it. The barrel exports only the toolbar,
 * the router and the attribute subscription.
 */
export { HarnessLink } from './HarnessLink'
export { navigate, useRoute } from './router'
export { Toolbar } from './Toolbar'
export { useThemeAttributes } from './useThemeAttributes'
