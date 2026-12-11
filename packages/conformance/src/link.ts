import { userEvent } from 'vitest/browser'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { MountAdapter, Mounted } from './run'

/**
 * The law for Link's routing seam (`design/components/link.md`, Routing): given `onNavigate`, a
 * plain click on a link that opens in this tab goes to the app's router, with the browser's
 * navigation stopped, and a click on a link that opens in a new tab (`external`,
 * `target="_blank"`) stays the browser's, with `onNavigate` not called. Every renderer asks the
 * engine's `clickNavigatesHere`, so the two halves hold in each of them.
 *
 * A contract statement cannot say what the browser does with a click. So the law mounts Link's
 * fixture entries through the shell's own adapter, with a spy in `onNavigate`, presses the link,
 * and reads whether the click's default was prevented by the time it reached the window, where
 * the law then stops it so the test's page stays where it is. `conformanceLaw` calls it for every
 * generated shell, and the React shell's law calls it beside its contract statements.
 */

const HERE = 'standalone — a row, underlined on hover instead'
const NEW_TAB = 'external — a new tab, a glyph, and the rel that makes it safe'

/** Presses the link and says whether anything before the window stopped the browser following it. */
async function press(link: HTMLAnchorElement): Promise<boolean> {
  const heard: { prevented?: boolean } = {}
  const hold = (event: MouseEvent) => {
    if (event.target instanceof Node && link.contains(event.target)) {
      heard.prevented = event.defaultPrevented
      event.preventDefault()
    }
  }
  window.addEventListener('click', hold)
  try {
    await userEvent.click(link)
    await vi.waitFor(() => expect(heard.prevented, 'the click reached the window').toBeDefined())
    return heard.prevented === true
  } finally {
    window.removeEventListener('click', hold)
  }
}

export function linkLaw(shell: string, adapter: MountAdapter): void {
  describe(`Link's routing seam, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
    })

    const link = () => mounted?.root.querySelector('a[href]') as HTMLAnchorElement

    it('hands a plain click on a link that opens here to onNavigate, and stops the browser', async () => {
      const onNavigate = vi.fn<(href: string) => void>()
      mounted = await adapter.mount('Link', { state: HERE, overrides: { onNavigate } })
      const href = link().getAttribute('href')
      expect(await press(link())).toBe(true)
      expect(onNavigate).toHaveBeenCalledExactlyOnceWith(href)
    })

    it('leaves a click on a link that opens in a new tab to the browser', async () => {
      const onNavigate = vi.fn<(href: string) => void>()
      mounted = await adapter.mount('Link', { state: NEW_TAB, overrides: { onNavigate } })
      expect(link().getAttribute('target')).toBe('_blank')
      expect(await press(link())).toBe(false)
      expect(onNavigate).not.toHaveBeenCalled()
    })
  })
}
