import { render, screen } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { virtualListLaw, type VirtualListLawProps } from '@polymorph/conformance/virtual-list'
import { installTestTheme } from '@polymorph/engine/testing'
import { inbox } from './virtual-list.states'
import { VirtualList, type VirtualListProps } from './VirtualList'

/**
 * Which rows a VirtualList draws, where focus stays and when it asks for more
 * is the law every shell runs (`@polymorph/conformance/virtual-list`). The
 * tests after it are the claims a browser settles for the recipe and the
 * member's other states, which every shell shares.
 */

beforeAll(installTestTheme)

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<VirtualListProps>(true)
  })
})

virtualListLaw({
  shell: 'React',
  async mount({ props, onSelect, onLoadMore }) {
    const host = document.createElement('div')
    document.body.append(host)
    let held: VirtualListLawProps = props
    const draw = () => (
      <VirtualList
        label="Inbox"
        emptyState={{ title: 'No messages' }}
        {...held}
        {...(onSelect === undefined ? {} : { onSelect })}
        {...(onLoadMore === undefined ? {} : { onLoadMore })}
      />
    )
    const { rerender } = render(draw(), { container: host })
    return {
      host,
      set(next) {
        held = { ...held, ...next }
        rerender(draw())
      },
    }
  },
})

/** The VirtualList the test rendered. */
const root = () =>
  document.querySelector<HTMLElement>('[data-member="virtual-list"]') as HTMLElement

/** Renders a list in a box of the given width and 320px tall. */
function boxed(props: Partial<VirtualListProps>, width = 480, dir?: 'rtl') {
  return render(
    <div dir={dir} style={{ inlineSize: width, blockSize: 320 }}>
      <VirtualList label="Inbox" items={inbox(1_000)} emptyState={null} {...props} />
    </div>,
  )
}

const windowed = () =>
  vi.waitFor(() => expect(root().querySelector('ul')?.hasAttribute('data-windowed')).toBe(true))

describe('VirtualList — its states', () => {
  it('draws the empty state in place of the list, with no rows and nothing loading', () => {
    render(<VirtualList label="Inbox" items={[]} emptyState={{ title: 'No messages yet' }} />)
    expect(root().hasAttribute('data-empty')).toBe(true)
    expect(screen.getByText('No messages yet')).toBeTruthy()
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('keeps an empty list, named, where the page owns the empty case', () => {
    render(<VirtualList label="Inbox" items={[]} emptyState={null} />)
    expect(root().hasAttribute('data-empty')).toBe(false)
    expect(screen.getByRole('list', { name: 'Inbox' }).children).toHaveLength(0)
  })

  it('draws placeholder rows, hidden from assistive technology, while the first rows load', () => {
    render(<VirtualList label="Inbox" items={[]} loading emptyState={{ title: 'No messages' }} />)
    expect(root().hasAttribute('data-loading')).toBe(true)
    expect(root().hasAttribute('data-empty')).toBe(false)
    expect(root().querySelectorAll('[aria-hidden="true"] [data-member="skeleton"]').length).toBe(6)
    expect(screen.getByRole('status').textContent).toBe('Loading')
  })

  it('says what loads in the host’s words', () => {
    render(
      <VirtualList
        label="Bandeja"
        items={[]}
        loading
        emptyState={null}
        messages={{ loading: 'Cargando' }}
      />,
    )
    expect(screen.getByRole('status').textContent).toBe('Cargando')
  })

  it('is a tab stop named by its label while it scrolls', async () => {
    boxed({})
    await vi.waitFor(() =>
      expect(screen.getByRole('region', { name: 'Inbox' }).getAttribute('tabindex')).toBe('0'),
    )
  })

  it('is no tab stop when its rows fit', async () => {
    boxed({ items: inbox(2) })
    await windowed()
    expect(screen.queryByRole('region')).toBeNull()
  })
})

describe('VirtualList — the recipe', () => {
  it('draws its rows across a 320px column, with nothing scrolling sideways', async () => {
    boxed({ onSelect: () => {}, leading: (item) => <span>{item.title[0]}</span> }, 320)
    await windowed()
    const port = root().querySelector('ul')?.parentElement as HTMLElement
    expect(port.scrollWidth).toBeLessThanOrEqual(port.clientWidth)
    const first = root().querySelector('li') as HTMLElement
    expect(first.getBoundingClientRect().width).toBeLessThanOrEqual(320)
  })

  it('starts a row at the right edge in a right-to-left page', async () => {
    boxed({ leading: (item) => <span data-testid={item.id}>{item.title[0]}</span> }, 480, 'rtl')
    await windowed()
    const mark = screen.getByTestId('m0')
    const title = screen.getAllByText('Ada Okafor')[0] as HTMLElement
    expect(mark.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      title.getBoundingClientRect().right,
    )
  })

  it('draws the rule above every row but the first, whichever rows are drawn', async () => {
    boxed({})
    await windowed()
    const [first, second] = Array.from(root().querySelectorAll('li')) as HTMLElement[]
    expect(getComputedStyle(first as HTMLElement).borderTopWidth).toBe('0px')
    expect(getComputedStyle(second as HTMLElement).borderTopWidth).toBe('1px')
  })

  it('marks the current row as List marks its current item', async () => {
    boxed({
      items: inbox(20).map((item, at) => ({ ...item, href: `#${item.id}`, current: at === 1 })),
    })
    await windowed()
    const current = root().querySelector('li[data-current]') as HTMLElement
    expect(current.getAttribute('aria-posinset')).toBe('2')
    expect(current.querySelector('a')?.getAttribute('aria-current')).toBe('page')
  })
})
