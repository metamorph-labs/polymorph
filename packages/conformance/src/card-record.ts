import { page } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { MountAdapter } from './run'

/**
 * The law for Card's record (`design/components/card.md`, The record), which every web shell's
 * Card test calls with its own adapter. It reads, from entries of the states fixture, where the
 * header row is drawn and in what order, the look of a record's name against a section's
 * overline in each size and under a media part, the room under the header, the wrapping of a
 * long name inside the card, and which element a press on the trailing part reaches. A contract
 * statement reads attributes, names and handlers, and not a box or a computed style
 * (`docs/conformance.md`), so this is a law of its own.
 */

const SECTION = 'titled — one heading, drawn as Dashboard.Panel draws its own'
const PLAIN = 'default'
const SMALL = 'small — the pane inset, for a card that is one of many'
const RECORD = 'a record — a mark, a name, a line under it and a status, then the measure'
const LINKED = 'a linked record under a picture — the link covers the name and the status'
const LONG = 'a record whose name and line are long — they wrap inside the card'
const CONTROL = 'a record with a control at its end — in a card with no link it takes its own press'

export interface CardRecordLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

const box = (element: Element) => element.getBoundingClientRect()
const px = (value: string) => Number.parseFloat(value)

/** The element a press at the centre of `element` lands on. */
function hitAt(element: Element): Element | null {
  const { left, top, width, height } = box(element)
  return document.elementFromPoint(left + width / 2, top + height / 2)
}

/** A token's value as the page computes it: a length in pixels, or a colour. */
function token(name: string): { length: number; colour: string } {
  const probe = document.createElement('div')
  probe.style.setProperty('inline-size', `var(${name})`)
  probe.style.setProperty('color', `var(${name})`)
  probe.style.setProperty('position', 'absolute')
  document.body.append(probe)
  const style = getComputedStyle(probe)
  const value = { length: px(style.inlineSize), colour: style.color }
  probe.remove()
  return value
}

export function cardRecordLaw({ shell, adapter }: CardRecordLaw): void {
  describe(`${shell} Card — the record`, () => {
    beforeAll(installTestTheme)

    let unmount: (() => void) | undefined

    afterEach(async () => {
      unmount?.()
      unmount = undefined
      // The runner's own window, so the tests after these draw as they would without them.
      await page.viewport(1280, 800)
    })

    async function draw(state: string, width = 800) {
      await page.viewport(width, 600)
      const mounted = await adapter.mount('Card', { state })
      unmount = mounted.unmount
      const card = mounted.root.querySelector<HTMLElement>('[data-member="card"]')
      expect(card, `the entry "${state}" draws a Card`).not.toBeNull()
      return card as HTMLElement
    }

    function part(card: HTMLElement, name: string): HTMLElement {
      const found = card.querySelector<HTMLElement>(`[data-card-part="${name}"]`)
      expect(found, `the ${name} part`).not.toBeNull()
      return found as HTMLElement
    }

    /** Holds the title to the name's look: Heading's `md` step, primary, as written. */
    function isName(title: HTMLElement) {
      const style = getComputedStyle(title)
      expect(px(style.fontSize)).toBeCloseTo(token('--pm-text-md-size').length, 1)
      expect(style.textTransform).toBe('none')
      expect(style.color).toBe(token('--pm-text-primary').colour)
    }

    it('draws the header row before the children: the mark, the name over its line, the status', async () => {
      const card = await draw(RECORD)
      const header = part(card, 'header')
      expect(card.firstElementChild, 'the header is the card’s first part').toBe(header)
      const leading = part(card, 'leading')
      const description = part(card, 'description')
      const trailing = part(card, 'trailing')
      const title = header.querySelector<HTMLElement>('h2')
      expect(title?.textContent?.trim()).toBe('Priya Raman')
      // In the order List.Item draws them, the name before its line.
      const parts = [leading, title as HTMLElement, description, trailing]
      for (const [at, each] of parts.slice(1).entries()) {
        expect(
          (parts[at] as HTMLElement).compareDocumentPosition(each) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy()
      }
      // The measure is a child, under the header.
      const meter = card.querySelector('[role="meter"]')
      expect(meter, 'the Meter').not.toBeNull()
      expect(box(meter as Element).top).toBeGreaterThanOrEqual(box(header).bottom)
      expect(px(getComputedStyle(header).marginBottom)).toBe(token('--pm-space-4').length)

      isName(title as HTMLElement)
      const line = getComputedStyle(description)
      expect(px(line.fontSize)).toBeCloseTo(token('--pm-text-sm-size').length, 1)
      expect(line.color).toBe(token('--pm-text-secondary').colour)

      // One row: the mark centred on the text, and the status at the row's end, centred on the
      // name's first line, so it reads as the name's status and not as the line's.
      const centre = (element: Element) => box(element).top + box(element).height / 2
      const text = (title as HTMLElement).parentElement as HTMLElement
      expect(Math.abs(centre(leading) - centre(text))).toBeLessThan(1)
      const nameLine = px(getComputedStyle(title as HTMLElement).lineHeight)
      const firstLine = box(title as HTMLElement).top + nameLine / 2
      expect(
        Math.abs(centre(trailing) - firstLine),
        'the status is on the name’s first line',
      ).toBeLessThan(1)
      expect(box(leading).right).toBeLessThanOrEqual(box(text).left)
      expect(Math.abs(box(trailing).right - box(header).right)).toBeLessThan(1)
    })

    it('keeps a section’s title the overline, with no header row', async () => {
      const card = await draw(SECTION)
      expect(card.querySelector('[data-card-part="header"]')).toBeNull()
      const style = getComputedStyle(card.querySelector('h2') as HTMLElement)
      expect(style.textTransform).toBe('uppercase')
      expect(px(style.fontSize)).toBeCloseTo(token('--pm-text-xs-size').length, 1)
      expect(style.color).toBe(token('--pm-text-secondary').colour)
    })

    it('gives a small card the pane inset', async () => {
      const plain = await draw(PLAIN)
      expect(px(getComputedStyle(plain).paddingTop)).toBe(token('--pm-inset-surface').length)
      unmount?.()
      const small = await draw(SMALL)
      expect(small.getAttribute('data-size')).toBe('sm')
      expect(px(getComputedStyle(small).paddingTop)).toBe(token('--pm-inset-pane').length)
      expect(px(getComputedStyle(small).paddingLeft)).toBe(token('--pm-inset-pane').length)
    })

    it('draws a linked record’s name as a name in a small card under media, and covers its status', async () => {
      const card = await draw(LINKED)
      const body = part(card, 'body')
      const header = part(card, 'header')
      expect(header.parentElement, 'the header is in the body under the media').toBe(body)
      isName(header.querySelector('h2') as HTMLElement)
      // Nothing follows the header, so the body's inset is the same under it as above it.
      expect(px(getComputedStyle(header).marginBottom)).toBe(0)
      const inset = token('--pm-inset-pane').length
      expect(Math.abs(box(body).bottom - box(header).bottom - inset)).toBeLessThan(1)
      // The link covers the header: a press on the status opens the card.
      const cover = body.querySelector<HTMLElement>(':scope > a[href]')
      expect(cover, 'the cover').not.toBeNull()
      expect(hitAt(part(card, 'trailing'))).toBe(cover)
      expect(hitAt(header.querySelector('h2') as HTMLElement)).toBe(cover)
    })

    it('wraps a long name and line inside a narrow card, which the header never widens', async () => {
      const card = await draw(LONG, 320)
      const header = part(card, 'header')
      const title = header.querySelector<HTMLElement>('h2') as HTMLElement
      const description = part(card, 'description')
      const edge = box(card).right - px(getComputedStyle(card).paddingRight)
      expect(box(card).right).toBeLessThanOrEqual(320)
      expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth)
      for (const each of [header, title, description, part(card, 'trailing')]) {
        expect(box(each).right, each.textContent ?? '').toBeLessThanOrEqual(edge + 0.5)
      }
      // Wrapped, not cut: every word is drawn, on more than one line.
      const lineHeight = px(getComputedStyle(title).lineHeight)
      expect(box(title).height).toBeGreaterThan(lineHeight * 1.5)
      expect(title.scrollHeight).toBeLessThanOrEqual(title.clientHeight + 1)
      expect(getComputedStyle(title).textOverflow).not.toBe('ellipsis')
    })

    it('lets a control at the end of a record with no link take its own press', async () => {
      const card = await draw(CONTROL)
      expect(card.querySelector('a[href]'), 'a card with no link draws no cover').toBeNull()
      const button = part(card, 'trailing').querySelector('button') as HTMLElement
      expect(button, 'the trailing Button').not.toBeNull()
      expect(hitAt(button)?.closest('button')).toBe(button)
      isName(part(card, 'header').querySelector('h2') as HTMLElement)
    })
  })
}
