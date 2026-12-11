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

/** What `clickNavigatesHere` reads of a click: a DOM event, or React's synthetic one. */
export interface LinkClick {
  readonly defaultPrevented: boolean
  readonly button: number
  readonly metaKey: boolean
  readonly ctrlKey: boolean
  readonly shiftKey: boolean
  readonly altKey: boolean
  readonly currentTarget: EventTarget | null
}

/**
 * Whether a click on a link would navigate this tab (`design/components/link.md`, Routing): the
 * primary button, no modifier key, no other handler has taken it, and the element that handles
 * the click opens its link here, with no `target` or `_self`. Every other click opens a tab or a
 * window, or saves the link, and stays the browser's, as router libraries leave it. Every member
 * that routes its clicks, in every renderer, asks this before it calls a router.
 */
export function clickNavigatesHere(event: LinkClick): boolean {
  const element = event.currentTarget
  const target =
    element !== null && 'getAttribute' in element
      ? (element as Element).getAttribute('target')
      : null
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    (target === null || target === '' || target === '_self')
  )
}
