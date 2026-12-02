import { render } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'
import { Combobox } from './Combobox'
import { Input } from './Input'
import { MultiSelect } from './MultiSelect'
import { Select } from './Select'
import { TagInput } from './TagInput'

/**
 * The fields share one inset. A MultiSelect and a TagInput hold chips, which sit closer to the
 * edge than text does, so their recipes cannot take Input's padding whole. These tests hold what
 * a person sees when the fields stand side by side: with no chip, the text starts where Input's
 * does, and a MultiSelect's chevron ends where Select's and Combobox's do.
 */

const OPTIONS = [
  { value: 'wifi', label: 'Wi-Fi' },
  { value: 'pool', label: 'Pool' },
]
const SIZES = ['sm', 'md', 'lg'] as const
type Size = (typeof SIZES)[number]

beforeAll(installTestTheme)

/** Each member in a column of its own, so every field has the same width. */
function mount(size: Size, chosen: string[] = []) {
  const { container } = render(
    <div style={{ display: 'grid', inlineSize: 320 }}>
      <Input size={size} aria-label="Name" placeholder="Any name" />
      <Select size={size} aria-label="Rating" options={OPTIONS} placeholder="Any rating" />
      <Combobox size={size} aria-label="City" options={OPTIONS} placeholder="Any city" />
      <MultiSelect
        size={size}
        aria-label="Amenities"
        options={OPTIONS}
        defaultValue={chosen}
        placeholder="Any amenity"
      />
      <TagInput size={size} aria-label="Tags" defaultValue={chosen} placeholder="Any tag" />
    </div>,
  )
  const field = (member: string) => {
    const found = container.querySelector(`[data-member="${member}"]`)
    if (!(found instanceof HTMLElement)) throw new Error(`no ${member}`)
    return found
  }
  return { field }
}

/** How far the member's text entry starts from the field's own edge. */
function textStart(field: HTMLElement): number {
  const entry = field.querySelector('input:not([type="hidden"])')
  if (entry === null) throw new Error('no text entry')
  const style = getComputedStyle(entry)
  return (
    entry.getBoundingClientRect().left +
    parseFloat(style.paddingLeft) +
    parseFloat(style.borderLeftWidth) -
    field.getBoundingClientRect().left
  )
}

/** How far the member's last glyph ends from the field's own edge. */
function chevronEnd(field: HTMLElement): number {
  const glyphs = field.querySelectorAll('svg')
  const glyph = glyphs[glyphs.length - 1]
  if (glyph === undefined) throw new Error('no chevron')
  return field.getBoundingClientRect().right - glyph.getBoundingClientRect().right
}

describe.each(SIZES)('the field inset at %s', (size) => {
  it('starts the text of an empty MultiSelect and TagInput where Input starts its own', () => {
    const { field } = mount(size)
    const input = textStart(field('input'))
    expect(input).toBeGreaterThan(0)
    expect(textStart(field('combobox'))).toBeCloseTo(input, 0)
    expect(textStart(field('multi-select'))).toBeCloseTo(input, 0)
    expect(textStart(field('tag-input'))).toBeCloseTo(input, 0)
  })

  it("ends a MultiSelect's chevron where Select's and Combobox's end", () => {
    const { field } = mount(size)
    const select = chevronEnd(field('select'))
    expect(select).toBeGreaterThan(0)
    expect(chevronEnd(field('combobox'))).toBeCloseTo(select, 0)
    expect(chevronEnd(field('multi-select'))).toBeCloseTo(select, 0)
  })

  it('keeps a chip closer to the edge than text', () => {
    const { field } = mount(size, ['wifi'])
    const input = textStart(mount(size).field('input'))
    for (const member of ['multi-select', 'tag-input']) {
      const chip = field(member).querySelector('li')
      if (chip === null) throw new Error(`no chip in ${member}`)
      const start = chip.getBoundingClientRect().left - field(member).getBoundingClientRect().left
      expect(start).toBeGreaterThan(0)
      expect(start).toBeLessThan(input)
    }
  })
})
