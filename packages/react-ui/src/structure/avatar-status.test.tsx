import { render, screen } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'
import { Avatar, type AvatarStatus } from './Avatar'

/**
 * Avatar's status, in a real browser.
 *
 * The status is optional and additive, so an avatar without one renders what it rendered
 * before. With one, the four states differ by the mark's shape and not only its colour, the
 * mark scales with the avatar and is drawn whole on its edge, and the status has words: in the
 * name of an avatar that stands alone, and read beside a visible name.
 */

beforeAll(installTestTheme)

const STATUSES: AvatarStatus[] = ['online', 'away', 'busy', 'offline']

function mount(node: React.ReactElement): HTMLElement {
  return render(node).container.firstElementChild as HTMLElement
}

const mark = (root: HTMLElement) => root.querySelector('[aria-hidden="true"]:empty') as HTMLElement

describe('without a status', () => {
  it('renders what it rendered before: no mark, no words, the same name and hiding', () => {
    const alone = mount(<Avatar name="Ada Lovelace" label="Ada Lovelace" />)
    expect(alone.hasAttribute('data-status')).toBe(false)
    expect(alone.getAttribute('aria-label')).toBe('Ada Lovelace')
    expect(alone.textContent).toBe('AL')
    expect(alone.children).toHaveLength(1)
    expect(getComputedStyle(alone).overflow).toBe('hidden')

    const beside = mount(<Avatar name="Ada Lovelace" />)
    expect(beside.getAttribute('aria-hidden')).toBe('true')
    expect(beside.firstElementChild?.hasAttribute('aria-hidden')).toBe(false)
  })
})

describe('the words', () => {
  it('join the name of an avatar that stands alone', () => {
    const root = mount(<Avatar name="Ada Lovelace" label="Ada Lovelace" status="away" />)
    expect(root.dataset['status']).toBe('away')
    expect(screen.getByRole('img', { name: 'Ada Lovelace Away' })).toBe(root)
  })

  it('come from messages, so a product in another language replaces them', () => {
    mount(
      <Avatar
        name="Ada Lovelace"
        label="Ada Lovelace"
        status="busy"
        messages={{ online: 'En ligne', away: 'Absente', busy: 'Occupée', offline: 'Hors ligne' }}
      />,
    )
    expect(screen.getByRole('img', { name: 'Ada Lovelace Occupée' })).toBeTruthy()
  })

  it('are read beside a visible name, where the avatar is otherwise hidden', () => {
    const root = mount(<Avatar name="Grace Hopper" status="busy" />)
    // The status is information the name beside it does not carry, so the root is not hidden.
    expect(root.hasAttribute('aria-hidden')).toBe(false)
    expect(root.getAttribute('role')).toBeNull()
    const words = screen.getByText('Busy')
    expect(words.closest('[aria-hidden="true"]')).toBeNull()
    // Visually hidden: one structural pixel.
    expect(words.getBoundingClientRect().width).toBeLessThanOrEqual(1)
    // The initials stay a picture of the name.
    expect(screen.getByText('GH').getAttribute('aria-hidden')).toBe('true')
  })

  it('name each member of a group', () => {
    render(
      <Avatar.Group label="On call">
        <Avatar name="Ada Lovelace" status="online" />
        <Avatar name="Alan Turing" status="offline" />
      </Avatar.Group>,
    )
    expect(screen.getByRole('img', { name: 'Ada Lovelace Online' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Alan Turing Offline' })).toBeTruthy()
  })
})

describe('the mark', () => {
  /** What the mark draws, with its colours left out: the shape alone. */
  function shape(status: AvatarStatus): string {
    const style = getComputedStyle(mark(mount(<Avatar name="Ada Lovelace" status={status} />)))
    const gradient = style.backgroundImage === 'none' ? 'plain' : style.backgroundSize
    return `${style.borderTopStyle} ${gradient}`
  }

  it('draws each status in a shape of its own, so none is colour alone', () => {
    const shapes = STATUSES.map(shape)
    expect(new Set(shapes).size).toBe(STATUSES.length)
  })

  it('is a third of the avatar at every size', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const root = mount(<Avatar name="Ada Lovelace" size={size} status="online" />)
      const ratio = mark(root).getBoundingClientRect().width / root.getBoundingClientRect().width
      expect(ratio).toBeCloseTo(1 / 3, 2)
    }
  })

  it('sits in the bottom corner at the inline end, unclipped, ringed in the surface', () => {
    const root = mount(<Avatar name="Ada Lovelace" status="online" />)
    const box = root.getBoundingClientRect()
    const dot = mark(root).getBoundingClientRect()
    expect(dot.right).toBeCloseTo(box.right, 0)
    expect(dot.bottom).toBeCloseTo(box.bottom, 0)
    expect(getComputedStyle(root).overflow).toBe('visible')
    expect(getComputedStyle(mark(root)).boxShadow).toMatch(/2px/)
  })

  it('sits at the inline end right to left too', () => {
    const root = render(
      <div dir="rtl">
        <Avatar name="Ada Lovelace" status="online" />
      </div>,
    ).container.querySelector('[data-member="avatar"]') as HTMLElement
    expect(mark(root).getBoundingClientRect().left).toBeCloseTo(
      root.getBoundingClientRect().left,
      0,
    )
  })

  it('is not covered by the next avatar in a group', () => {
    const { container } = render(
      <Avatar.Group label="On call">
        <Avatar name="Ada Lovelace" status="busy" />
        <Avatar name="Grace Hopper" />
      </Avatar.Group>,
    )
    const first = container.querySelector('[data-member="avatar"]') as HTMLElement
    const dot = mark(first).getBoundingClientRect()
    expect(document.elementFromPoint(dot.left + dot.width / 2, dot.top + dot.height / 2)).toBe(
      mark(first),
    )
    // The next avatar's surface ring, which a hit test does not see, would paint over the mark's
    // inline end. The marks paint above the avatars, in the group's own stacking context.
    expect(getComputedStyle(mark(first)).zIndex).not.toBe('auto')
    expect(getComputedStyle(first.parentElement as HTMLElement).isolation).toBe('isolate')
  })
})
