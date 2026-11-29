import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { MountAdapter } from './run'

/**
 * The law for Card's media (`design/components/card.md`, The media), which
 * every web shell's Card test calls with its own adapter. A contract statement
 * reads attributes, names and handlers, and not a box or a press that lands on
 * one element over another (`docs/conformance.md`), so the law reads where the
 * media is drawn and which element a real press reaches, from two entries of
 * the states fixture.
 *
 * A real press is the test runner's: it presses the element's centre and fails
 * when another element would take the press there, so a control the cover
 * covers fails at the press. The cover's `href` is a fragment, and the law
 * stops each navigation at the document, so a press that reaches the cover
 * leaves the page where it is.
 */

const MEDIA = 'with media — a picture edge to edge at the top, clipped to the corners'
const LINKED = 'a Carousel in a linked card’s media — its controls stay operable'
const PLAIN = 'default'

export interface CardMediaLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

const box = (element: Element) => element.getBoundingClientRect()

/** The element a press at the centre of `element` lands on. */
function hitAt(element: Element): Element | null {
  const { left, top, width, height } = box(element)
  return document.elementFromPoint(left + width / 2, top + height / 2)
}

export function cardMediaLaw({ shell, adapter }: CardMediaLaw): void {
  describe(`${shell} Card — the media`, () => {
    beforeAll(installTestTheme)

    let unmount: (() => void) | undefined
    let stop: ((event: Event) => void) | undefined

    afterEach(async () => {
      unmount?.()
      unmount = undefined
      if (stop) document.removeEventListener('click', stop)
      stop = undefined
      // The runner's own window, so the tests after these draw as they would without them.
      await page.viewport(1280, 800)
    })

    async function draw(state: string) {
      await page.viewport(800, 600)
      const mounted = await adapter.mount('Card', { state })
      unmount = mounted.unmount
      const card = mounted.root.querySelector<HTMLElement>('[data-member="card"]')
      expect(card, `the entry "${state}" draws a Card`).not.toBeNull()
      return card as HTMLElement
    }

    /** Counts the clicks that reach the cover, and stops the navigation each would make. */
    function watch(cover: HTMLElement): { readonly count: number } {
      const reached = { count: 0 }
      cover.addEventListener('click', () => {
        reached.count += 1
      })
      stop = (event: Event) => event.preventDefault()
      document.addEventListener('click', stop)
      return reached
    }

    it('draws the media edge to edge at the top, inside the border, and pads the body under it', async () => {
      const plain = Number.parseFloat(getComputedStyle(await draw(PLAIN)).paddingTop)
      unmount?.()
      const card = await draw(MEDIA)
      const media = card.querySelector<HTMLElement>('[data-card-part="media"]')
      const body = card.querySelector<HTMLElement>('[data-card-part="body"]')
      expect(media, 'the media part').not.toBeNull()
      expect(body, 'the body under the media').not.toBeNull()
      const style = getComputedStyle(card)
      const edge = Number.parseFloat(style.borderTopWidth)
      const outer = box(card)
      const inner = box(media as HTMLElement)
      expect(Math.abs(inner.top - (outer.top + edge))).toBeLessThan(1)
      expect(Math.abs(inner.left - (outer.left + edge))).toBeLessThan(1)
      expect(Math.abs(inner.width - card.clientWidth)).toBeLessThan(1)
      expect(inner.height, 'the picture holds its box').toBeGreaterThan(0)
      // The card clips the picture to its own corners.
      expect(style.overflow).toBe('clip')
      expect(Number.parseFloat(style.paddingTop)).toBe(0)
      // The body has the padding a card without media has, and the title is in it.
      expect(Number.parseFloat(getComputedStyle(body as HTMLElement).paddingTop)).toBe(plain)
      expect(body?.querySelector('h2')?.textContent).toBe('Billing')
    })

    it('keeps the controls in a linked card’s media operable, and the rest of the card one link', async () => {
      const card = await draw(LINKED)
      const media = card.querySelector<HTMLElement>('[data-card-part="media"]') as HTMLElement
      const cover = card.querySelector<HTMLElement>('[data-card-part="body"] > a[href]')
      expect(cover, 'the cover').not.toBeNull()
      const link = cover as HTMLElement
      const reached = watch(link)
      const next = media.querySelector<HTMLElement>('button[aria-label="Next photograph"]')
      const dots = [...media.querySelectorAll<HTMLElement>('[data-carousel-part="dot"]')]
      expect(next, 'the Carousel’s next Button').not.toBeNull()

      // The next Button takes a press at its centre, and the press moves the Carousel.
      expect(hitAt(next as HTMLElement)?.closest('button')).toBe(next)
      await userEvent.click(next as HTMLElement)
      await expect.poll(() => dots[1]?.getAttribute('aria-current')).toBe('true')
      expect(reached.count, 'a press on a control of the media is not the link’s').toBe(0)

      // A press on the picture is the link's: the picture opens the card.
      const viewport = media.querySelector<HTMLElement>('[role="region"]') as HTMLElement
      await userEvent.click(viewport)
      expect(reached.count).toBe(1)

      // The body is under the cover: a press on its text is the link's own.
      const words = card.querySelector('p') as HTMLElement
      expect(hitAt(words)).toBe(link)
    })

    it('marks the card focused for its link alone, after the media’s controls in the order of focus', async () => {
      const card = await draw(LINKED)
      const media = card.querySelector<HTMLElement>('[data-card-part="media"]') as HTMLElement
      const link = card.querySelector<HTMLElement>(
        '[data-card-part="body"] > a[href]',
      ) as HTMLElement
      const next = media.querySelector<HTMLElement>(
        'button[aria-label="Next photograph"]',
      ) as HTMLElement
      // The cover is the card's last stop: the media's controls come first, as they are drawn.
      expect(next.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

      next.focus({ focusVisible: true } as FocusOptions)
      expect(getComputedStyle(card).outlineStyle).toBe('none')
      link.focus({ focusVisible: true } as FocusOptions)
      expect(getComputedStyle(card).outlineStyle).toBe('solid')
    })
  })
}
