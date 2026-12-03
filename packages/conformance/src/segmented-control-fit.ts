import { getByRole } from '@testing-library/dom'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { IconRole } from '@polymorph/engine'
import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for a SegmentedControl offered less than its natural width
 * (`design/components/segmented-control.md`, Recipe: track), which every web shell's
 * SegmentedControl test calls with a mount of its own. The track is never wider than what
 * holds it: the segments share the width it is offered equally, a label that does not fit ends
 * in an ellipsis, and each segment's name is its whole label. Each option has an icon, which
 * keeps its size while the label gives up width.
 */

export interface SegmentedControlFitOption {
  readonly value: string
  readonly label: string
  readonly icon: IconRole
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

/** The control's track, the one radio group on the page. */
const track = (): HTMLElement => getByRole(document.body, 'radiogroup', { name: 'Show' })

/**
 * Mounts the control and gives the nearest element around it that draws a box the width
 * `width`, as a settings row on a phone would offer it.
 */
async function offered(law: SegmentedControlFitLaw, width: number) {
  await law.mount({ options: OPTIONS, label: 'Show' })
  const group = await vi.waitFor(() => track())
  let box = group.parentElement
  while (box !== null && getComputedStyle(box).display === 'contents') box = box.parentElement
  if (box === null) throw new Error('nothing around the control draws a box')
  box.style.inlineSize = `${width}px`
  const segments = OPTIONS.map(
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

export function segmentedControlFitLaw(law: SegmentedControlFitLaw): void {
  describe(`a SegmentedControl offered less than its natural width in ${law.shell}`, () => {
    beforeAll(installTestTheme)

    it('keeps its natural width, with every label whole, where there is room', async () => {
      const { segments } = await offered(law, 900)
      const widths = segments.map((segment) => Math.round(segment.getBoundingClientRect().width))
      expect(new Set(widths).size, `the segments are ${widths.join(', ')} wide`).toBe(1)
      for (const segment of segments) {
        const label = labelOf(segment)
        expect(label.scrollWidth, label.textContent ?? '').toBeLessThanOrEqual(label.clientWidth)
      }
    })

    it('takes the width it is offered, the segments equal, the labels cut with their names whole', async () => {
      const { box, group, segments } = await offered(law, 180)
      expect(group.getBoundingClientRect().right).toBeLessThanOrEqual(
        box.getBoundingClientRect().right + 0.5,
      )
      const widths = segments.map((segment) => Math.round(segment.getBoundingClientRect().width))
      expect(new Set(widths).size, `the segments are ${widths.join(', ')} wide`).toBe(1)
      const cut = labelOf(segments[2] as HTMLElement)
      expect(cut.textContent?.trim()).toBe('Cancelled')
      expect(cut.scrollWidth, 'the longest label is not cut').toBeGreaterThan(cut.clientWidth)
      expect(getComputedStyle(cut).textOverflow).toBe('ellipsis')
      for (const segment of segments) {
        const glyph = segment.querySelector('svg')
        if (glyph === null) throw new Error('a segment draws no icon')
        const { width, height } = glyph.getBoundingClientRect()
        expect(width, 'an icon has no width').toBeGreaterThan(0)
        expect(Math.abs(width - height), `an icon is ${width} by ${height}`).toBeLessThan(0.5)
      }
    })
  })
}
