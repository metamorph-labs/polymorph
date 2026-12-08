import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { fixedWidthHost, installTestTheme } from '@polymorph/engine/testing'
import { tokenColor, tokenLength } from '../controls/token-probe'
import { FeatureGrid, type FeatureGridItem, type FeatureGridProps } from './FeatureGrid'

/**
 * FeatureGrid: a list of features, each a heading and a sentence, with a mark
 * that is decoration and a title that may be a link.
 *
 * What needs a browser: the columns the container's width gives, measured from
 * the boxes; the titles of one row on one line when the marks above them
 * differ, which is the subgrid; and a link's click handed to the router.
 */

beforeAll(installTestTheme)

const hosts: HTMLElement[] = []
afterEach(() => {
  for (const host of hosts.splice(0)) host.remove()
})

/** A host of a width in rem, removed after the test. */
function host(rem: number): HTMLElement {
  const element = fixedWidthHost(rem * 16)
  hosts.push(element)
  return element
}

const FEATURES: FeatureGridItem[] = [
  { id: 'a', title: 'Accessible', description: 'Works from the keyboard.', icon: 'visible' },
  { id: 'b', title: 'Any language', description: 'Every word can be replaced.', icon: 'comment' },
  { id: 'c', title: 'Responsive', description: 'Fits the space it is given.', icon: 'device' },
  { id: 'd', title: 'Light and dark', description: 'Follows the device.', icon: 'mode-dark' },
]

/** The number of features on the first row, read from where the boxes are. */
function acrossFirstRow(list: HTMLElement): number {
  const items = Array.from(list.children) as HTMLElement[]
  const top = items[0]?.getBoundingClientRect().top
  return items.filter((item) => item.getBoundingClientRect().top === top).length
}

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<FeatureGridProps>(true)
  })
})

describe('FeatureGrid', () => {
  it('is a list with one item per feature, in the order given', () => {
    render(<FeatureGrid features={FEATURES} />)
    const list = screen.getByRole('list')
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(items.map((item) => within(item).getByRole('heading').textContent)).toEqual([
      'Accessible',
      'Any language',
      'Responsive',
      'Light and dark',
    ])
  })

  it('draws each title as a heading at the level the caller sets, level 2 by default', () => {
    const { unmount } = render(<FeatureGrid features={FEATURES} />)
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(4)
    unmount()

    render(<FeatureGrid features={FEATURES} headingLevel={4} />)
    expect(screen.getAllByRole('heading', { level: 4 })).toHaveLength(4)
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0)
  })

  it('draws every level the same, because the level is the outline', () => {
    const { unmount } = render(<FeatureGrid features={FEATURES.slice(0, 1)} />)
    const two = getComputedStyle(screen.getByRole('heading'))
    const look = { size: two.fontSize, weight: two.fontWeight, color: two.color }
    unmount()

    render(<FeatureGrid features={FEATURES.slice(0, 1)} headingLevel={3} />)
    const three = getComputedStyle(screen.getByRole('heading', { level: 3 }))
    expect({ size: three.fontSize, weight: three.fontWeight, color: three.color }).toEqual(look)
    expect(three.color).toBe(tokenColor('--pm-text-primary'))
  })

  it('keeps the mark out of what a screen reader hears', () => {
    render(<FeatureGrid features={FEATURES} />)
    const item = screen.getAllByRole('listitem')[0] as HTMLElement
    const mark = item.firstElementChild as HTMLElement
    expect(mark.getAttribute('aria-hidden')).toBe('true')
    expect(mark.querySelector('svg')).not.toBeNull()
    expect(within(item).queryByRole('img')).toBeNull()
  })

  it('draws no mark for a feature without an icon', () => {
    render(<FeatureGrid features={[{ id: 'a', title: 'Typed', description: 'Checked.' }]} />)
    const item = screen.getByRole('listitem')
    expect(item.querySelector('svg')).toBeNull()
    expect(item.children).toHaveLength(1)
  })

  it('renders nothing for no features', () => {
    const { container } = render(<FeatureGrid features={[]} />)
    expect(container.innerHTML).toBe('')
  })
})

describe('the columns', () => {
  it('draws `columns` across where the container has room', () => {
    render(<FeatureGrid features={FEATURES} columns={4} />, { container: host(60) })
    expect(acrossFirstRow(screen.getByRole('list'))).toBe(4)
  })

  it('draws half of them, rounded up, in the middle band', () => {
    render(<FeatureGrid features={FEATURES} columns={3} />, { container: host(36) })
    expect(acrossFirstRow(screen.getByRole('list'))).toBe(2)
  })

  it('draws one across in a narrow container, as on a phone', () => {
    render(<FeatureGrid features={FEATURES} columns={4} />, { container: host(20) })
    const list = screen.getByRole('list')
    expect(acrossFirstRow(list)).toBe(1)
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    )
  })

  it('keeps a feature alone on the last row in its own track', () => {
    // Three features at `columns={3}` in the middle band: two, then one at half width.
    render(<FeatureGrid features={FEATURES.slice(0, 3)} columns={3} />, { container: host(36) })
    const [first, , third] = screen.getAllByRole('listitem') as HTMLElement[]
    expect(third?.getBoundingClientRect().width).toBe(first?.getBoundingClientRect().width)
  })
})

describe('the rows', () => {
  it('starts the titles of one row on one line when a mark is missing', () => {
    const features = [FEATURES[0], { ...FEATURES[1], icon: undefined }, FEATURES[2]]
    render(<FeatureGrid features={features as FeatureGridItem[]} />, { container: host(60) })
    const tops = screen
      .getAllByRole('heading')
      .map((title) => Math.round(title.getBoundingClientRect().top))
    expect(new Set(tops).size).toBe(1)
  })

  it('starts a description under its own title, not under the longest title of its row', () => {
    const features = [
      { ...FEATURES[0], title: 'A title long enough to wrap onto a second line in its column' },
      FEATURES[1],
      FEATURES[2],
    ]
    render(<FeatureGrid features={features as FeatureGridItem[]} />, { container: host(48) })
    const gaps = screen.getAllByRole('heading').map((title) => {
      const description = title.nextElementSibling as HTMLElement
      return description.getBoundingClientRect().top - title.getBoundingClientRect().bottom
    })
    expect(new Set(gaps).size).toBe(1)
    expect(gaps[0]).toBe(Number.parseFloat(tokenLength('--pm-space-2')))
  })

  it('puts the room between two rows of features above the second, and none above the first', () => {
    render(<FeatureGrid features={FEATURES} columns={2} />, { container: host(60) })
    const [first, , third] = screen.getAllByRole('listitem') as HTMLElement[]
    const list = screen.getByRole('list')
    expect(first?.getBoundingClientRect().top).toBe(list.getBoundingClientRect().top)
    expect(
      (third?.getBoundingClientRect().top ?? 0) - (first?.getBoundingClientRect().bottom ?? 0),
    ).toBe(Number.parseFloat(tokenLength('--pm-space-7')))
  })

  it('leaves no room above the titles when no feature has a mark', () => {
    const plain = FEATURES.map(({ id, title, description }) => ({ id, title, description }))
    render(<FeatureGrid features={plain} />)
    const item = screen.getAllByRole('listitem')[0] as HTMLElement
    const title = within(item).getByRole('heading')
    expect(title.getBoundingClientRect().top).toBe(item.getBoundingClientRect().top)
  })

  it('holds the words of a later row inside the list when no feature has a mark', () => {
    const plain = FEATURES.map(({ id, title, description }) => ({ id, title, description }))
    render(<FeatureGrid features={plain} columns={2} />, { container: host(60) })
    const list = screen.getByRole('list')
    const [first, , third] = screen.getAllByRole('listitem') as HTMLElement[]
    const words = within(third as HTMLElement).getByText('Fits the space it is given.')
    // The room above the second row is added to the list's height, and taken from no feature.
    expect(third?.getBoundingClientRect().height).toBe(first?.getBoundingClientRect().height)
    expect(words.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      list.getBoundingClientRect().bottom,
    )
  })
})

describe('a feature that links', () => {
  const linked: FeatureGridItem[] = [
    { ...(FEATURES[0] as FeatureGridItem), href: '/accessible' },
    FEATURES[1] as FeatureGridItem,
  ]

  it('makes the title a link inside its heading, named by the title', () => {
    render(<FeatureGrid features={linked} />)
    const link = screen.getByRole('link', { name: 'Accessible' })
    expect(link.getAttribute('href')).toBe('/accessible')
    expect(link.closest('h2')).not.toBeNull()
    // The feature with no link is text.
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(getComputedStyle(link).color).toBe(tokenColor('--pm-accent-text'))
  })

  it('hands a click that would navigate this tab to `onNavigate`', () => {
    const navigate = vi.fn()
    render(<FeatureGrid features={linked} onNavigate={navigate} />)
    const link = screen.getByRole('link', { name: 'Accessible' })
    const followed = fireEvent.click(link)
    expect(navigate).toHaveBeenCalledWith('/accessible')
    // `fireEvent` returns false when the default was prevented: the browser did not follow it.
    expect(followed).toBe(false)
  })
})
