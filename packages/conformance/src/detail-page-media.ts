import { page } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { MountAdapter } from './run'

/**
 * The law for DetailPage's picture (`design/archetypes/detail-page.md`, The
 * page's picture), which every web shell's DetailPage test calls with its own
 * adapter. A contract statement reads attributes, names and handlers, and not a
 * box or an order (`docs/conformance.md`), so the law reads where the picture
 * is drawn from the states fixture entry with `media`: after the way back and
 * before the title in the document, at the width of the page's content box, at
 * its own ratio, and the page's gutter above the header. Without a way back
 * (`detail-page.md`, The way back) the page draws no back control, and the
 * picture is first, at the page's top padding.
 */

const PICTURE = 'a picture above the title — the page opens with it'
const NO_WAY_BACK = 'no way back — the frame draws it, so the picture is first'

export interface DetailPageMediaLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

const box = (element: Element) => element.getBoundingClientRect()

const follows = (first: Node, then: Node) =>
  (first.compareDocumentPosition(then) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

export function detailPageMediaLaw({ shell, adapter }: DetailPageMediaLaw): void {
  describe(`${shell} DetailPage — the page's picture`, () => {
    beforeAll(installTestTheme)

    let unmount: (() => void) | undefined

    afterEach(async () => {
      unmount?.()
      unmount = undefined
      // The runner's own window, so the tests after these draw as they would without them.
      await page.viewport(1280, 800)
    })

    for (const width of [1280, 400]) {
      it(`draws it after the way back and before the title, as wide as the content box, at ${width}`, async () => {
        await page.viewport(width, 800)
        const mounted = await adapter.mount('DetailPage', { state: PICTURE })
        unmount = mounted.unmount
        const root = mounted.root.querySelector<HTMLElement>('[data-member="detail-page"]')
        expect(root, 'the entry draws a DetailPage').not.toBeNull()
        const detail = root as HTMLElement
        const media = detail.querySelector<HTMLElement>('[data-detail-page-part="media"]')
        const back = detail.querySelector<HTMLElement>('button')
        const title = detail.querySelector<HTMLElement>('h1')
        expect(media, 'the picture').not.toBeNull()
        expect(back && title).toBeTruthy()
        const picture = media as HTMLElement
        // The way back, then the picture, then the name, in the document and on the screen.
        expect(follows(back as Node, picture)).toBe(true)
        expect(follows(picture, title as Node)).toBe(true)
        expect(box(picture).top).toBeGreaterThanOrEqual(box(back as HTMLElement).bottom - 0.5)
        expect(box(title as HTMLElement).top).toBeGreaterThan(box(picture).bottom)
        // As wide as the content box: the page's width less its padding.
        const style = getComputedStyle(detail)
        const content =
          detail.clientWidth -
          Number.parseFloat(style.paddingLeft) -
          Number.parseFloat(style.paddingRight)
        expect(Math.abs(box(picture).width - content)).toBeLessThan(1)
        // At the picture's own ratio, 16:9.
        expect(box(picture).width / box(picture).height).toBeCloseTo(16 / 9, 1)
        // The page's gutter separates it from the header.
        const header = (title as HTMLElement).closest('h1')?.parentElement?.parentElement
        expect(header).toBeTruthy()
        const gutter = Number.parseFloat(style.rowGap)
        expect(
          Math.abs(box(header as HTMLElement).top - box(picture).bottom - gutter),
        ).toBeLessThan(1)
      })
    }

    it('draws no back control without a way back, and the picture at the top of the content box', async () => {
      const mounted = await adapter.mount('DetailPage', { state: NO_WAY_BACK })
      unmount = mounted.unmount
      const detail = mounted.root.querySelector<HTMLElement>('[data-member="detail-page"]')
      expect(detail, 'the entry draws a DetailPage').not.toBeNull()
      const root = detail as HTMLElement
      expect(root.querySelector('button'), 'a back control').toBeNull()
      const picture = root.querySelector<HTMLElement>('[data-detail-page-part="media"]')
      expect(picture, 'the picture').not.toBeNull()
      // The picture is the page's first child, at the page's top padding: nothing above it moved.
      expect(root.firstElementChild).toBe(picture)
      const top = box(root).top + Number.parseFloat(getComputedStyle(root).paddingTop)
      expect(Math.abs(box(picture as HTMLElement).top - top)).toBeLessThan(1)
    })
  })
}
