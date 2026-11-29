/**
 * The application's navigation, given once to the application provider
 * (`PageTransitions`' `onNavigate`, `design/conventions/page-transitions.md`)
 * and read by every member that takes an `href` and routes its clicks
 * (`design/components/link.md`, Routing). A member's own `onNavigate` wins; a
 * member with neither leaves the click to the browser.
 *
 * It is held here, outside any framework's context, so a member reads it at
 * the moment of the click: a click comes after the provider has mounted, in
 * every renderer, while a member's first render can come before the
 * provider's effects have run. The provider gives it on mount and takes it
 * back on unmount. One application mounts one provider, so the last one given
 * is the one in force, and taking one back restores the one before it.
 */

type Navigate = (href: string) => void

const given: Navigate[] = []

/**
 * Gives the application's navigation to every member that routes, until the
 * returned function takes it back.
 */
export function provideAppNavigation(navigate: Navigate): () => void {
  given.push(navigate)
  return () => {
    const at = given.lastIndexOf(navigate)
    if (at !== -1) given.splice(at, 1)
  }
}

/** The application's navigation, or `undefined` when no provider gave one. */
export function appNavigation(): Navigate | undefined {
  return given[given.length - 1]
}
