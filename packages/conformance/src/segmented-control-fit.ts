import { getByRole } from '@testing-library/dom'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { IconRole } from '@polymorph/engine'
import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for a SegmentedControl offered less than its natural width
 * (`design/components/segmented-control.md`, Recipe: track, and Padding gives way before a
 * label is cut), which every web shell's SegmentedControl test calls with a mount of its own.
 * The track is never wider than what holds it, and with room the segments are equal. A
 * segment's side padding gives way first, down to `--pm-space-3`, and a segment is never
 * narrower than its label at that padding, so no label is cut. Where the labels do not fit the
 * track at all, the track pans sideways with every label whole, the least padding on both
 * sides and each icon at full size. Each segment's name is its whole label. A control with
 * room draws §2's padding.
 */

export interface SegmentedControlFitOption {
  readonly value: string
  readonly label: string
  readonly icon?: IconRole
}

export interface SegmentedControlFitLaw {
  /** The shell's name as the law's titles say it: `Svelte`. */
  readonly shell: string
  /** Mounts one SegmentedControl with these props, uncontrolled. */
  mount(props: {
    readonly options: readonly SegmentedControlFitOption[]
    readonly label: string
  }): Promise<unknown>
}

const OPTIONS: readonly SegmentedControlFitOption[] = [
  { value: 'upcoming', label: 'Upcoming', icon: 'calendar' },
  { value: 'past', label: 'Past', icon: 'time' },
  { value: 'cancelled', label: 'Cancelled', icon: 'close' },
]

/** Six short labels, which §2's padding cuts in a phone's width and the least padding does not. */
const RATIOS: readonly SegmentedControlFitOption[] = [
  '1:1',
  '4:5',
  '4:3',
  '3:2',
  '16:9',
  '21:9',
].map((ratio) => ({ value: ratio, label: ratio }))

/** The width the six ratios are offered: a phone's settings row. */
const PHONE_ROW = 319

/** The control's track, the one radio group on the page. */
const track = (name: string): HTMLElement => getByRole(document.body, 'radiogroup', { name })

/**
 * Mounts the control and gives the nearest element around it that draws a box the width
 * `width`, as a settings row on a phone would offer it.
 */
async function offered(
  law: SegmentedControlFitLaw,
  width: number,
  options: readonly SegmentedControlFitOption[] = OPTIONS,
  label = 'Show',
) {
  await law.mount({ options, label })
  const group = await vi.waitFor(() => track(label))
  let box = group.parentElement
  while (box !== null && getComputedStyle(box).display === 'contents') box = box.parentElement
  if (box === null) throw new Error('nothing around the control draws a box')
  box.style.inlineSize = `${width}px`
  const segments = options.map(
    (option) => getByRole(group, 'radio', { name: option.label }) as HTMLElement,
  )
  return { box, group, segments }
}

/** The text of a segment's label, the last element it holds. */
const labelOf = (segment: HTMLElement): HTMLElement => {
  const label = segment.lastElementChild
  if (!(label instanceof HTMLElement)) throw new Error('a segment has no label element')
  return label
}

/**
 * The space between a segment's edges and what it draws: from its start edge to its icon, or
 * to its label when it has none, and from its label to its end edge. The page is left to right.
 */
function sides(segment: HTMLElement): { start: number; end: number } {
  const box = segment.getBoundingClientRect()
  const first = segment.querySelector('svg') ?? labelOf(segment)
  return {
    start: first.getBoundingClientRect().left - box.left,
    end: box.right - labelOf(segment).getBoundingClientRect().right,
  }
}

/** A token's computed length in pixels, read through an element that is sized by it. */
function tokenPixels(name: string): number {
  const probe = document.createElement('div')
  probe.style.height = `var(${name})`
  document.body.append(probe)
  const length = parseFloat(getComputedStyle(probe).height)
  probe.remove()
  return length
}

/** The least side padding a segment gives way to. */
const LEAST = '--pm-space-3'
/** §2's padding-x at the control's default size, `md`. */
const DESIGNED = '--pm-space-5'

export function segmentedControlFitLaw(law: SegmentedControlFitLaw): void {
  describe(`a SegmentedControl offered less than its natural width in ${law.shell}`, () => {
    beforeAll(installTestTheme)

    it('keeps its natural width, with every label whole and §2’s padding, where there is room', async () => {
      const { segments } = await offered(law, 900)
      const widths = segments.map((segment) => Math.round(segment.getBoundingClientRect().width))
      expect(new Set(widths).size, `the segments are ${widths.join(', ')} wide`).toBe(1)
      for (const segment of segments) {
        const label = labelOf(segment)
        expect(label.scrollWidth, label.textContent ?? '').toBeLessThanOrEqual(label.clientWidth)
      }
      // The widest label sets every segment's width, so its segment has §2's padding and no
      // more. Which label is widest is the font's to say, so it is measured.
      const width = (segment: HTMLElement) => labelOf(segment).getBoundingClientRect().width
      const widest = sides(segments.reduce((a, b) => (width(b) > width(a) ? b : a)))
      expect(widest.start).toBeCloseTo(tokenPixels(DESIGNED), 0)
      expect(widest.end).toBeCloseTo(tokenPixels(DESIGNED), 0)
    })

    it('gives way in its side padding before it cuts a label', async () => {
      const { group, segments } = await offered(law, PHONE_ROW, RATIOS, 'Crop')
      expect(group.getBoundingClientRect().width).toBeLessThanOrEqual(PHONE_ROW + 0.5)
      for (const segment of segments) {
        const label = labelOf(segment)
        expect(label.scrollWidth, `"${label.textContent}" is cut`).toBeLessThanOrEqual(
          label.clientWidth,
        )
        const { start, end } = sides(segment)
        expect(
          start,
          `"${label.textContent}" is nearer its start edge than the least padding`,
        ).toBeGreaterThanOrEqual(tokenPixels(LEAST) - 0.5)
        expect(Math.abs(start - end), `"${label.textContent}" is not centred`).toBeLessThan(1)
      }
      // At §2's padding the longest ratio would not fit its segment, so its padding gave way.
      const longest = segments[5] as HTMLElement
      expect(
        labelOf(longest).getBoundingClientRect().width + 2 * tokenPixels(DESIGNED),
      ).toBeGreaterThan(longest.getBoundingClientRect().width)
    })

    it('stays in the width it is offered and pans, every label whole at the least padding', async () => {
      const { box, group, segments } = await offered(law, 180)
      expect(group.getBoundingClientRect().right).toBeLessThanOrEqual(
        box.getBoundingClientRect().right + 0.5,
      )
      // The three labels do not fit 180px at the least padding, so the track holds more than it shows.
      expect(group.scrollWidth, 'the track does not pan').toBeGreaterThan(group.clientWidth)
      for (const segment of segments) {
        const label = labelOf(segment)
        expect(label.scrollWidth, `"${label.textContent}" is cut`).toBeLessThanOrEqual(
          label.clientWidth,
        )
        // A segment at its least width keeps the least padding on both sides.
        const { start, end } = sides(segment)
        expect(start).toBeCloseTo(tokenPixels(LEAST), 0)
        expect(end).toBeCloseTo(tokenPixels(LEAST), 0)
        const glyph = segment.querySelector('svg')
        if (glyph === null) throw new Error('a segment draws no icon')
        const { width, height } = glyph.getBoundingClientRect()
        expect(width, 'an icon has no width').toBeGreaterThan(0)
        expect(Math.abs(width - height), `an icon is ${width} by ${height}`).toBeLessThan(0.5)
      }
      expect(getByRole(group, 'radio', { name: 'Cancelled' })).toBe(segments[2])
    })
  })
}
