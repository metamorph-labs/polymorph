/**
 * A development warning for a law a type cannot express, the counterpart of
 * the React foundation's `useDevWarning` for a framework that is not React. A
 * member calls it from an effect, so the message appears once per mount and
 * again when the condition changes, not once per render.
 *
 * `process.env.NODE_ENV` is written as the bare member expression that every
 * application bundler replaces, so the body drops out of the application's
 * production build. The engine's own library build leaves it in place, because
 * the application decides which build it is. It is declared locally, because
 * the engine compiles with no ambient environment types.
 */

import { gallerySlug } from './slug'

declare const process: { env: { NODE_ENV?: string } }

export function devWarning(unlawful: boolean, message: string): void {
  if (process.env.NODE_ENV === 'production') return
  if (unlawful) console.warn(`polymorph: ${message}`)
}

/** The page archetypes, each of which brings its own measure and insets. */
export const PAGE_ARCHETYPES = [
  'ListPage',
  'DetailPage',
  'FormPage',
  'SettingsPage',
  'Dashboard',
  'SearchPage',
  'MasterDetailPage',
  'ConversationPage',
  'AuthPage',
]

/**
 * Warns in development when AppShell's `contentLayout="page"` reading surface
 * holds a page archetype. The surface and the archetype each draw the page's
 * insets, so the content starts twice as far from the edge as either intends.
 * `page` is the surface; a shell with `contentLayout="full"` has none and
 * passes `null`. Reads the DOM now and again when the surface's content
 * changes, because a router puts the archetype several components below the
 * shell and draws it after the shell mounts. Each archetype is reported once.
 * Returns the function that stops watching.
 */
export function watchArchetypeInPage(page: Element | null | undefined): () => void {
  if (process.env.NODE_ENV === 'production' || page == null) return () => {}
  const told = new WeakSet<Element>()
  const check = () => {
    for (const name of PAGE_ARCHETYPES) {
      const found = page.querySelector(`[data-member="${gallerySlug(name)}"]`)
      if (found === null || told.has(found)) continue
      told.add(found)
      devWarning(
        true,
        `AppShell: contentLayout="page" holds a ${name}, which brings its own measure and ` +
          'insets, so the page is inset twice. Leave contentLayout at "full" for a page built on ' +
          'a page archetype; "page" is for a screen composed straight from controls.',
      )
    }
  }
  check()
  const View = page.ownerDocument.defaultView?.MutationObserver
  if (View === undefined) return () => {}
  const observer = new View(check)
  observer.observe(page, { childList: true, subtree: true })
  return () => observer.disconnect()
}
