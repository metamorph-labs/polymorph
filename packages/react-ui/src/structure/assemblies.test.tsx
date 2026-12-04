import { cleanup, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { createAgentBridge } from '@polymorph/engine/agent'
import { PAGER_ADDRESSES, pagerHoldLaw } from '@polymorph/conformance/pager-hold'
import { Button } from '../controls/Button'
import { DateRangePicker } from '../controls/DateRangePicker'
import { FormField } from '../controls/FormField'
import { SearchInput, type SearchInputProps } from '../controls/SearchInput'
import { SegmentedControl } from '../controls/SegmentedControl'
import { Select } from '../controls/Select'
import { Slider } from '../controls/Slider'
import { tokenLength } from '../controls/token-probe'
import { fixedWidthHost, installTestTheme } from '@polymorph/engine/testing'
import { Card } from './Card'
import { DataTable, type DataTableColumn, type DataTableProps } from './DataTable'
import { FilterBar, type FilterBarProps } from './FilterBar'
import { Pagination, paginationWindow, type PaginationProps } from './Pagination'

/**
 * The list assemblies: DataTable, FilterBar and Pagination.
 *
 * They compose components that are already tested, so these tests cover the
 * wiring and each one's few decisions: the pagination window, the tri-state
 * select-all, when a clear button exists, and what a table shows instead of rows.
 */

beforeAll(installTestTheme)

/**
 * How many lines a set of flex children occupies.
 *
 * Measured from each box's vertical *centre*, not its top: these rows centre
 * their items, so a short count beside a tall field shares a centre, not a top.
 */
/**
 * How many lines the items are laid out on: items whose boxes overlap from top to bottom share
 * a line, whether the line centres them or puts them at its top.
 */
function lines(items: HTMLElement[]): number {
  const boxes = items.map((item) => item.getBoundingClientRect()).sort((a, b) => a.top - b.top)
  let count = 0
  let bottom = -Infinity
  for (const box of boxes) {
    if (box.top >= bottom - 0.5) {
      count += 1
      bottom = box.bottom
    } else {
      bottom = Math.max(bottom, box.bottom)
    }
  }
  return count
}

describe('the closed surfaces', () => {
  it('leave no way to style any of them from a call site', () => {
    assertGoverned<SearchInputProps>(true)
    assertGoverned<FilterBarProps>(true)
    assertGoverned<PaginationProps>(true)
    assertGoverned<DataTableProps<{ id: string }>>(true)
  })
})

describe('SearchInput', () => {
  it('is a search box to assistive technology as well as visually', () => {
    render(<SearchInput aria-label="Search tickets" />)
    expect(screen.getByRole('searchbox', { name: 'Search tickets' })).toBeTruthy()
  })

  it('fixes the glyph and the clear button', () => {
    // The glyph and the clear button are set here and not exposed as props, so
    // screens do not each decide whether a search box is clearable.
    render(<SearchInput defaultValue="webhook" aria-label="Search" />)
    expect(screen.getByRole('button', { name: /clear/i })).toBeTruthy()
    expect(screen.getByRole('searchbox').parentElement?.querySelector('svg')).not.toBeNull()
  })

  it('replaces the hint with the clear button once there is a value', async () => {
    const { container } = render(<SearchInput shortcut="⌘K" aria-label="Search" />)
    const root = container.firstElementChild as HTMLElement
    expect(root.dataset['shortcut']).toBe('')
    expect(screen.getByText('⌘K')).toBeTruthy()

    await userEvent.type(screen.getByRole('searchbox'), 'web')
    expect(root.dataset['shortcut']).toBeUndefined()
    expect(screen.queryByText('⌘K')).toBeNull()
  })

  it('hides the hint while the field has focus', async () => {
    const { container } = render(<SearchInput shortcut="⌘K" aria-label="Search" />)
    const root = container.firstElementChild as HTMLElement

    await userEvent.click(screen.getByRole('searchbox'))
    expect(root.dataset['shortcut']).toBeUndefined()
  })

  it('never lets the hint take a click meant for the field', () => {
    render(<SearchInput shortcut="⌘K" aria-label="Search" />)
    const hint = screen.getByText('⌘K').closest('span[aria-hidden]') as HTMLElement
    expect(getComputedStyle(hint).pointerEvents).toBe('none')
  })
})

describe('Pagination', () => {
  /**
   * The window is the component's logic. Everything else is Buttons, so only the
   * arithmetic can be wrong, often only on later pages such as 6 of 12.
   */
  describe('the window', () => {
    it('shows every page when the window reaches both ends', () => {
      // From the middle of five, `page ± 1` plus the two ends is all of them.
      expect(paginationWindow(3, 5)).toEqual([1, 2, 3, 4, 5])
    })

    it('elides even a short tail, because the window size is fixed', () => {
      // Five pages viewed from the first still hide 3 and 4. A fixed-size window,
      // because "show everything if it nearly fits" changes width while paging.
      expect(paginationWindow(1, 5)).toEqual([1, 2, 'ellipsis', 5])
    })

    it('collapses a real gap into an ellipsis', () => {
      expect(paginationWindow(6, 12)).toEqual([1, 'ellipsis', 5, 6, 7, 'ellipsis', 12])
    })

    it('renders a single missing page rather than eliding it', () => {
      // Hiding one page behind a symbol of the same width would make that page
      // unreachable and save no space.
      expect(paginationWindow(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
    })

    it('widens with the sibling count', () => {
      expect(paginationWindow(6, 12, 2)).toEqual([1, 'ellipsis', 4, 5, 6, 7, 8, 'ellipsis', 12])
    })

    it('is empty below two pages, because that is not a paginated list', () => {
      expect(paginationWindow(1, 1)).toEqual([])
      expect(paginationWindow(1, 0)).toEqual([])
    })

    it('never runs off either end', () => {
      expect(paginationWindow(1, 12)).toEqual([1, 2, 'ellipsis', 12])
      expect(paginationWindow(12, 12)).toEqual([1, 'ellipsis', 11, 12])
    })
  })

  function pager(props: Partial<PaginationProps> = {}) {
    const onPageChange = vi.fn()
    render(<Pagination page={3} pageCount={7} onPageChange={onPageChange} {...props} />)
    return onPageChange
  }

  it('marks the current page for screen readers too', () => {
    pager()
    expect(screen.getByRole('button', { name: 'Page 3' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('button', { name: 'Page 4' }).getAttribute('aria-current')).toBeNull()
  })

  it('names a numbered button as a page and still shows the digit', () => {
    // From the spec: `label="Page N"` with a visible digit, because "3" alone is
    // ambiguous. The name contains the visible text, so speech input still works
    // (WCAG 2.5.3).
    pager()
    expect(screen.getByRole('button', { name: 'Page 3' }).textContent).toBe('3')
  })

  it('uses no solid button, which the page keeps for its own action', () => {
    pager()
    expect(screen.getByRole('button', { name: 'Page 3' }).dataset['variant']).toBe('soft')
  })

  it('calls onPageChange with the chosen page', async () => {
    const onPageChange = pager()
    await userEvent.click(screen.getByRole('button', { name: 'Page 4' }))
    expect(onPageChange).toHaveBeenCalledWith(4)

    await userEvent.click(screen.getByRole('button', { name: 'Previous page' }))
    expect(onPageChange).toHaveBeenLastCalledWith(2)
  })

  it('disables previous and next at the ends', () => {
    pager({ page: 1 })
    expect(screen.getByRole('button', { name: 'Previous page' })).toHaveProperty('disabled', true)

    render(<Pagination page={7} pageCount={7} onPageChange={vi.fn()} />)
    expect(screen.getAllByRole('button', { name: 'Next page' })[1]).toHaveProperty('disabled', true)
  })

  it('is a named landmark, so it can be jumped to', () => {
    pager({ label: 'Ticket pages' })
    expect(screen.getByRole('navigation', { name: 'Ticket pages' })).toBeTruthy()
  })

  it('uses localized messages when given', () => {
    pager({
      messages: { previous: 'Page précédente', next: 'Page suivante', page: (n) => `Page nº ${n}` },
    })
    expect(screen.getByRole('button', { name: 'Page précédente' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Page suivante' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Page nº 3' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Previous page' })).toBeNull()
  })

  describe('a pager the app holds', () => {
    it('disables every control, the current page too, and asks for nothing', () => {
      const onPageChange = pager({ disabled: true })

      const buttons = screen.getAllByRole('button')
      // Both arrows and the pages 1, 2, 3, 4 and 7.
      expect(buttons).toHaveLength(7)
      for (const button of buttons) {
        expect(button, button.getAttribute('aria-label') ?? '').toHaveProperty('disabled', true)
        button.click()
      }
      expect(onPageChange).not.toHaveBeenCalled()
      expect(screen.getByRole('navigation').hasAttribute('data-disabled')).toBe(true)
    })

    it('still says which page is current', () => {
      pager({ disabled: true })
      const current = screen.getByRole('button', { name: 'Page 3' })
      expect(current.getAttribute('aria-current')).toBe('page')
      expect(current.dataset['variant']).toBe('soft')
    })

    it('stays drawn, and gives the controls back when the hold ends', () => {
      const held = (disabled: boolean) => (
        <Pagination page={1} pageCount={7} disabled={disabled} onPageChange={() => {}} />
      )
      const { rerender } = render(held(true))
      rerender(held(false))

      expect(screen.getByRole('button', { name: 'Next page' })).toHaveProperty('disabled', false)
      expect(screen.getByRole('button', { name: 'Page 2' })).toHaveProperty('disabled', false)
      // The first page has no previous one, so the hold ending does not enable that arrow.
      expect(screen.getByRole('button', { name: 'Previous page' })).toHaveProperty('disabled', true)
      expect(screen.getByRole('navigation').hasAttribute('data-disabled')).toBe(false)
    })

    it('is not marked as held without the prop', () => {
      pager()
      expect(screen.getByRole('navigation').hasAttribute('data-disabled')).toBe(false)
      expect(screen.getByRole('button', { name: 'Page 4' })).toHaveProperty('disabled', false)
    })

    it('still renders nothing for a single page', () => {
      pager({ pageCount: 1, page: 1, disabled: true })
      expect(screen.queryByRole('navigation')).toBeNull()
    })
  })

  describe('with addresses (`pagination.md`, Behavior)', () => {
    const getPageHref = (page: number) => `#page-${page}`

    it('links every other page and both arrows to their addresses, under their buttons’ names', () => {
      pager({ getPageHref })

      expect(screen.getByRole('link', { name: 'Previous page' }).getAttribute('href')).toBe(
        '#page-2',
      )
      expect(screen.getByRole('link', { name: 'Next page' }).getAttribute('href')).toBe('#page-4')
      // Pages 1, 2, 4 and 7 around the current page 3, each showing its digit.
      for (const page of [1, 2, 4, 7]) {
        const link = screen.getByRole('link', { name: `Page ${page}` })
        expect(link.getAttribute('href')).toBe(`#page-${page}`)
        expect(link.textContent).toBe(String(page))
      }
    })

    it('keeps the current page a button, never a link to itself', () => {
      pager({ getPageHref })
      expect(screen.queryByRole('link', { name: 'Page 3' })).toBeNull()
      const [current, ...others] = screen.getAllByRole('button')
      expect(others).toHaveLength(0)
      expect(current?.getAttribute('aria-label')).toBe('Page 3')
      expect(current?.getAttribute('aria-current')).toBe('page')
    })

    it('keeps an arrow with nowhere to go a disabled button', () => {
      pager({ getPageHref, page: 1 })
      expect(screen.getByRole('button', { name: 'Previous page' })).toHaveProperty('disabled', true)
      expect(screen.getByRole('link', { name: 'Next page' }).getAttribute('href')).toBe('#page-2')
      cleanup()

      pager({ getPageHref, page: 7 })
      expect(screen.getByRole('button', { name: 'Next page' })).toHaveProperty('disabled', true)
      expect(screen.getByRole('link', { name: 'Previous page' }).getAttribute('href')).toBe(
        '#page-6',
      )
    })

    it('links no arrow to a page the list does not have', () => {
      // A `page` past the end: the page before it does not exist either, so previous stays a
      // button, and no address for a missing page is in the document.
      pager({ getPageHref, page: 10 })
      expect(screen.queryByRole('link', { name: 'Previous page' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Previous page' })).toHaveProperty(
        'disabled',
        false,
      )
      expect(document.querySelector('a[href="#page-9"]')).toBeNull()
    })

    it('draws no link while the app holds the pager', () => {
      const onPageChange = pager({ getPageHref, disabled: true })
      expect(screen.queryAllByRole('link')).toHaveLength(0)
      const buttons = screen.getAllByRole('button')
      expect(buttons).toHaveLength(7)
      for (const button of buttons) expect(button).toHaveProperty('disabled', true)
      expect(onPageChange).not.toHaveBeenCalled()
    })

    it('calls onPageChange for a plain click, in place of the browser’s navigation', async () => {
      const onPageChange = pager({ getPageHref })
      let prevented: boolean | undefined
      const watch = (event: MouseEvent) => {
        prevented = event.defaultPrevented
        event.preventDefault()
      }
      document.addEventListener('click', watch)
      try {
        await userEvent.click(screen.getByRole('link', { name: 'Page 4' }))
      } finally {
        document.removeEventListener('click', watch)
      }
      expect(onPageChange).toHaveBeenCalledExactlyOnceWith(4)
      expect(prevented).toBe(true)
    })

    it('calls onPageChange for the click Enter makes on a focused link', async () => {
      const onPageChange = pager({ getPageHref })
      const watch = (event: MouseEvent) => event.preventDefault()
      document.addEventListener('click', watch)
      try {
        screen.getByRole('link', { name: 'Next page' }).focus()
        await userEvent.keyboard('{Enter}')
      } finally {
        document.removeEventListener('click', watch)
      }
      expect(onPageChange).toHaveBeenCalledExactlyOnceWith(4)
    })

    it('leaves a click with a modifier key or another button to the browser', () => {
      const onPageChange = pager({ getPageHref })
      const link = screen.getByRole('link', { name: 'Page 4' })
      for (const init of [
        { metaKey: true },
        { ctrlKey: true },
        { shiftKey: true },
        { altKey: true },
        { button: 1 },
      ]) {
        expect(taken(link, init), JSON.stringify(init)).toBe(false)
      }
      expect(onPageChange).not.toHaveBeenCalled()
    })

    it('looks like the button it replaces', () => {
      render(<Pagination label="Buttons" page={3} pageCount={7} onPageChange={vi.fn()} />)
      render(
        <Pagination
          label="Links"
          page={3}
          pageCount={7}
          getPageHref={getPageHref}
          onPageChange={vi.fn()}
        />,
      )
      const within = (label: string, role: 'button' | 'link', name: string) =>
        screen
          .getAllByRole(role, { name })
          .find((control) => control.closest('nav')?.getAttribute('aria-label') === label)

      for (const name of ['Previous page', 'Page 4', 'Next page']) {
        const button = within('Buttons', 'button', name)
        const link = within('Links', 'link', name)
        if (button === undefined || link === undefined) throw new Error(`no ${name} control`)
        for (const attribute of ['data-variant', 'data-tone', 'data-size', 'data-icon-only']) {
          expect(link.getAttribute(attribute), `${name} ${attribute}`).toBe(
            button.getAttribute(attribute),
          )
        }
        const drawn = getComputedStyle(button)
        const linked = getComputedStyle(link)
        for (const property of [
          'color',
          'background-color',
          'border-radius',
          'font-size',
          'font-weight',
          'text-decoration-line',
          'cursor',
        ] as const) {
          expect(linked.getPropertyValue(property), `${name} ${property}`).toBe(
            drawn.getPropertyValue(property),
          )
        }
        expect(link.getBoundingClientRect().width).toBe(button.getBoundingClientRect().width)
        expect(link.getBoundingClientRect().height).toBe(button.getBoundingClientRect().height)
      }
    })

    it('draws only buttons without addresses', () => {
      pager()
      expect(screen.getByRole('navigation').querySelector('a')).toBeNull()
      // Both arrows and the pages 1, 2, 3, 4 and 7.
      expect(screen.getAllByRole('button')).toHaveLength(7)
    })
  })
})

/**
 * Dispatches a click on `link` and reports whether the member took the navigation from the
 * browser. A listener on the document hears the click after the member, reads its decision, and
 * then stops the navigation itself, so a click the member leaves alone does not move the runner's
 * page or open a tab.
 */
function taken(link: HTMLElement, init: MouseEventInit = {}): boolean {
  let prevented = false
  const watch = (event: MouseEvent) => {
    prevented = event.defaultPrevented
    event.preventDefault()
  }
  document.addEventListener('click', watch, { once: true })
  try {
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }))
  } finally {
    document.removeEventListener('click', watch)
  }
  return prevented
}

/**
 * Where focus goes when a hold disables the page button that has it, and when
 * the hold ends, which the law states once for every web shell. The pager is
 * mounted in a component that holds its `page` and its `disabled`, as the
 * application around it does.
 */
pagerHoldLaw({
  shell: 'React',
  member: 'Pagination',
  mount({ addressed, asked }) {
    let change: (next: { page?: number; disabled?: boolean }) => void = () => {}
    function Held() {
      const [held, setHeld] = useState({ page: 3, disabled: false })
      change = (next) =>
        setHeld((was) => ({
          page: next.page ?? was.page,
          disabled: next.disabled ?? was.disabled,
        }))
      return (
        <Pagination
          label="Tickets"
          page={held.page}
          pageCount={7}
          disabled={held.disabled}
          getPageHref={addressed ? PAGER_ADDRESSES.page : undefined}
          onPageChange={asked}
        />
      )
    }
    render(<Held />)
    return Promise.resolve({ set: (next) => change(next) })
  },
})

/**
 * An agent asks for a page by its number through the bridge, as the spec's `agent` fence declares
 * (`design/components/pagination.md`, Agent). The pager withholds its Buttons, so the bridge lists
 * one Pagination.
 */
describe('Pagination, for an agent', () => {
  it('asks for a page by its number, and lists no Button of its own', async () => {
    const bridge = createAgentBridge()
    try {
      const onPageChange = vi.fn()
      function Held() {
        const [page, setPage] = useState(3)
        return (
          <Pagination
            label="Tickets"
            page={page}
            pageCount={7}
            onPageChange={(next) => {
              onPageChange(next)
              setPage(next)
            }}
          />
        )
      }
      render(<Held />)
      const { members } = bridge.snapshot()
      expect(members.map((member) => member.member)).toEqual(['Pagination'])
      const [pager] = members
      expect(pager).toMatchObject({
        name: 'Tickets',
        state: { page: 3, 'page-count': 7, disabled: false },
        actions: [{ name: 'set', argument: 'number' }],
      })

      const asked = await bridge.act([{ id: pager?.id, action: 'set', value: 6 }])
      expect(asked.results[0]).toEqual({
        ok: true,
        id: pager?.id,
        changed: { page: { from: 3, to: 6 } },
      })
      expect(onPageChange).toHaveBeenLastCalledWith(6)
      expect(screen.getByRole('button', { name: 'Page 6' }).getAttribute('aria-current')).toBe(
        'page',
      )

      // The current page asks for nothing, and a page outside the count fails.
      await bridge.act([{ id: pager?.id, action: 'set', value: 6 }])
      expect(onPageChange).toHaveBeenCalledTimes(1)
      const outside = await bridge.act([{ id: pager?.id, action: 'set', value: 8 }])
      expect(outside.results[0]).toMatchObject({ ok: false, error: { code: 'failed' } })
      const fraction = await bridge.act([{ id: pager?.id, action: 'set', value: 2.5 }])
      expect(fraction.results[0]).toMatchObject({ ok: false, error: { code: 'failed' } })
      expect(onPageChange).toHaveBeenCalledTimes(1)
    } finally {
      bridge.dispose()
    }
  })

  it('lists no action while the app holds it', async () => {
    const bridge = createAgentBridge()
    try {
      const onPageChange = vi.fn()
      render(<Pagination page={3} pageCount={7} disabled onPageChange={onPageChange} />)
      const [pager] = bridge.snapshot().members
      expect(pager).toMatchObject({ state: { disabled: true }, actions: [] })
      const { results } = await bridge.act([{ id: pager?.id, action: 'set', value: 4 }])
      expect(results[0]).toMatchObject({ ok: false, error: { code: 'disabled' } })
      expect(onPageChange).not.toHaveBeenCalled()
    } finally {
      bridge.dispose()
    }
  })
})

describe('FilterBar', () => {
  function bar(props: Partial<FilterBarProps> = {}) {
    const onClear = vi.fn()
    render(
      <FilterBar isFiltered={false} onClear={onClear} {...props}>
        <span>filters</span>
      </FilterBar>,
    )
    return onClear
  }

  it('shows no clear button until something is filtered', () => {
    // A permanent clear button would suggest that filters are set when none
    // are.
    bar()
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  })

  it('shows the clear button as soon as something is filtered', async () => {
    const onClear = bar({ isFiltered: true })
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it('announces the count politely, as list-page.md asks', () => {
    bar({ resultCount: { shown: 4, total: 27 } })
    const count = screen.getByText('4 of 27 results')
    expect(count.getAttribute('aria-live')).toBe('polite')
  })
})

/**
 * An agent clears a FilterBar through the bridge, as the spec's `agent` fence declares
 * (`design/components/filter-bar.md`, Agent). The clear Button is withheld, and the application's
 * filters stay an agent's.
 */
describe('FilterBar, for an agent', () => {
  it('clears as the clear Button does, and lists the application’s filters within the bar', async () => {
    const bridge = createAgentBridge()
    try {
      const onClear = vi.fn()
      render(
        <FilterBar isFiltered onClear={onClear} resultCount={{ shown: 4, total: 27 }}>
          <Button variant="ghost" tone="neutral" size="sm" label="Assigned to me" />
        </FilterBar>,
      )
      const { members } = bridge.snapshot()
      const filters = members.find((member) => member.member === 'FilterBar')
      expect(filters).toMatchObject({
        state: { filtered: true, 'result-count': '4 of 27 results' },
        actions: [{ name: 'clear' }],
      })
      expect(
        members
          .filter((member) => member.member === 'Button')
          .map((member) => [member.name, member.within]),
      ).toEqual([['Assigned to me', filters?.id]])
      const { results } = await bridge.act([{ id: filters?.id, action: 'clear' }])
      expect(results[0]).toMatchObject({ ok: true })
      expect(onClear).toHaveBeenCalledTimes(1)
    } finally {
      bridge.dispose()
    }
  })

  it('refuses to clear while nothing is filtered', async () => {
    const bridge = createAgentBridge()
    try {
      const onClear = vi.fn()
      render(<FilterBar isFiltered={false} onClear={onClear} />)
      const [filters] = bridge.snapshot().members
      const { results } = await bridge.act([{ id: filters?.id, action: 'clear' }])
      expect(results[0]).toMatchObject({ ok: false, error: { code: 'failed' } })
      expect(onClear).not.toHaveBeenCalled()
    } finally {
      bridge.dispose()
    }
  })
})

/**
 * The toolbar rule (`docs/layout.md`).
 *
 * There is no `Toolbar` component; FilterBar is the row the rule describes. It
 * wraps with one gap for both axes, and below `36rem` each cluster takes its own
 * line, because a search, a filter and a count side by side at phone width are
 * too cramped.
 *
 * Widths are set on host elements and the window is never resized, which tests
 * the container-first rule directly.
 */
describe('FilterBar: the toolbar wraps, then stacks', () => {
  function barIn(width: number) {
    const host = fixedWidthHost(width)
    render(
      <FilterBar
        isFiltered
        onClear={() => {}}
        resultCount={{ shown: 4, total: 27 }}
        search={<SearchInput aria-label="Search tickets" />}
      >
        <Button size="sm" variant="outline" tone="neutral" label="Status" />
        <Button size="sm" variant="outline" tone="neutral" label="Assignee" />
      </FilterBar>,
      { container: host },
    )
    const bar = host.firstElementChild as HTMLElement
    const row = bar.firstElementChild as HTMLElement
    return { host, bar, row, clusters: [...row.children] as HTMLElement[] }
  }

  it('wraps, with one gap for both axes', () => {
    const { host, row } = barIn(360)
    const style = getComputedStyle(row)
    expect(style.flexWrap).toBe('wrap')
    expect(style.rowGap).toBe(style.columnGap)
    host.remove()
  })

  it('never pushes a control past the edge of its container', () => {
    // The phone-width requirement, measured: nothing overflows at the narrowest
    // container the vocabulary supports.
    const { host, bar, clusters } = barIn(320)
    const edge = bar.getBoundingClientRect().right
    for (const cluster of clusters) {
      expect(cluster.getBoundingClientRect().right, cluster.textContent ?? '').toBeLessThanOrEqual(
        edge + 1,
      )
    }
    host.remove()
  })

  it('gives every cluster its own line below 36rem', () => {
    const { host, bar, clusters } = barIn(400)
    const inner = bar.getBoundingClientRect().width

    expect(lines(clusters), 'the clusters shared a line').toBe(clusters.length)
    for (const cluster of clusters) {
      expect(cluster.getBoundingClientRect().width).toBeCloseTo(inner, 0)
    }
    host.remove()
  })

  it('keeps the clusters on one line in a wide container', () => {
    // The other side of the threshold. A rule that always stacked would pass the
    // test above and still be wrong.
    const { host, clusters } = barIn(900)
    expect(lines(clusters)).toBe(1)
    host.remove()
  })

  it('grows the search field to four of space-10 in a row with room to spare', () => {
    // At its own width a placeholder of three words ends in an ellipsis.
    const { host, row, clusters } = barIn(1100)
    const seat = row.firstElementChild as HTMLElement
    const field = screen
      .getByRole('searchbox')
      .closest('[data-member="search-input"]') as HTMLElement
    const most = 4 * Number.parseFloat(tokenLength('--pm-space-10'))
    expect(field.parentElement).toBe(seat)
    expect(Math.abs(seat.getBoundingClientRect().width - most)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(field.getBoundingClientRect().width - most)).toBeLessThanOrEqual(0.5)
    expect(lines(clusters)).toBe(1)
    host.remove()
  })

  it('measures its container and not the window', () => {
    // Two bars in one window give two results, which is the core of the
    // container-first rule.
    const narrow = barIn(400)
    const wide = barIn(900)

    expect(lines(narrow.clusters)).toBeGreaterThan(1)
    expect(lines(wide.clusters)).toBe(1)
    narrow.host.remove()
    wide.host.remove()
  })
})

/**
 * The folded form (`design/components/filter-bar.md`, Behaviour). With `fold`, the filters sit
 * behind one control that opens them in Popover's sheet presentation. With `'narrow'` the bar
 * measures its own width, so a bar in a narrow host folds and a bar in a wide one keeps its row,
 * whatever the window.
 */
describe('FilterBar: the folded form', () => {
  function folded(width: number, props: Partial<FilterBarProps> = {}) {
    const host = fixedWidthHost(width)
    const view = render(
      <FilterBar
        isFiltered
        onClear={() => {}}
        resultCount={{ shown: 4, total: 27 }}
        search={<SearchInput aria-label="Search tickets" />}
        fold="narrow"
        {...props}
      >
        <Button size="sm" variant="outline" tone="neutral" label="Status" />
        <Button size="sm" variant="outline" tone="neutral" label="Assignee" />
      </FilterBar>,
      { container: host },
    )
    const bar = host.firstElementChild as HTMLElement
    return { host, bar, view }
  }

  it('keeps the filters in the row by default', () => {
    const { host, bar } = folded(340, { fold: undefined })
    expect(bar.hasAttribute('data-folded')).toBe(false)
    expect(screen.getByRole('button', { name: 'Status' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull()
    host.remove()
  })

  it('folds below a 36rem bar, and keeps the row in a wide one', () => {
    const narrow = folded(340)
    expect(narrow.bar.hasAttribute('data-folded')).toBe(true)
    expect(narrow.bar.querySelector('[aria-label="Search tickets"]')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Status' })).toBeNull()
    narrow.host.remove()
    cleanup()

    const wide = folded(900)
    expect(wide.bar.hasAttribute('data-folded')).toBe(false)
    expect(screen.getByRole('button', { name: 'Status' })).toBeTruthy()
    wide.host.remove()
  })

  it('folds at every width with fold="always"', () => {
    const { host, bar } = folded(900, { fold: 'always' })
    expect(bar.hasAttribute('data-folded')).toBe(true)
    expect(screen.queryByRole('button', { name: 'Status' })).toBeNull()
    host.remove()
  })

  it('keeps the clear control beside the fold control while something is filtered', () => {
    const { host } = folded(340)
    const control = screen.getByRole('button', { name: 'Filters' })
    expect(control.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeTruthy()
    host.remove()
    cleanup()

    const none = folded(340, { isFiltered: false })
    expect(screen.getByRole('button', { name: 'Filters' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
    none.host.remove()
  })

  it('opens the filters in a dialog named by its words, and closes it on Escape', async () => {
    const { host } = folded(900, { fold: 'always' })
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    const panel = await screen.findByRole('dialog', { name: 'Filters' })
    expect(panel.querySelector('button')?.textContent).toBe('Status')
    expect(screen.getByRole('button', { name: 'Filters' }).getAttribute('aria-expanded')).toBe(
      'true',
    )
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    host.remove()
  })

  it('keeps the search on a line of its own and the fold control, clear and count on the next', () => {
    const { host, bar } = folded(340)
    const row = bar.firstElementChild as HTMLElement
    const [search, ...rest] = [...row.children] as HTMLElement[]
    expect(rest).toHaveLength(3)
    expect(lines([search as HTMLElement, rest[0] as HTMLElement])).toBe(2)
    expect(lines(rest), 'the fold control, clear and count did not share a line').toBe(1)
    const edge = bar.getBoundingClientRect().right
    for (const cluster of rest) {
      expect(cluster.getBoundingClientRect().right).toBeLessThanOrEqual(edge + 1)
    }
    host.remove()
  })

  it('closes the panel when the bar widens past the threshold, and does not reopen it', async () => {
    const { host, bar } = folded(340)
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await screen.findByRole('dialog', { name: 'Filters' })
    host.style.width = '900px'
    await vi.waitFor(() => expect(bar.hasAttribute('data-folded')).toBe(false))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(bar.contains(screen.getByRole('button', { name: 'Status' }))).toBe(true)
    host.style.width = '340px'
    await vi.waitFor(() => expect(bar.hasAttribute('data-folded')).toBe(true))
    expect(screen.queryByRole('dialog')).toBeNull()
    host.remove()
  })

  it('lays out its filters as compact fields of one width while wide', () => {
    // Without a width of its own a Slider takes the whole line, and a FormField around one
    // takes its label's width.
    const host = fixedWidthHost(1100)
    render(
      <FilterBar isFiltered={false} onClear={() => {}} fold="narrow">
        <Slider aria-label="Price" defaultValue={40} />
        <Select
          size="sm"
          aria-label="Rating"
          emptyOption="Any rating"
          options={[{ value: '4', label: '4 or more' }]}
        />
        <FormField label="Guests">
          <Slider defaultValue={2} />
        </FormField>
      </FilterBar>,
      { container: host },
    )
    const bar = host.firstElementChild as HTMLElement
    const fields = [...(bar.firstElementChild?.firstElementChild?.children ?? [])] as HTMLElement[]
    expect(fields).toHaveLength(3)
    expect(lines(fields), 'the fields did not share the row').toBe(1)
    const widths = fields.map((field) => Math.round(field.getBoundingClientRect().width))
    expect(new Set(widths).size, `the fields are ${widths.join(', ')} wide`).toBe(1)
    expect(widths[0]).toBeGreaterThanOrEqual(128)
    host.remove()
  })

  it('lines up the labels of its filters while wide, whatever each field holds under its label', () => {
    // A Slider that shows its value is taller than a Select by the value's line.
    const host = fixedWidthHost(1100)
    render(
      <FilterBar isFiltered={false} onClear={() => {}} fold="narrow">
        <FormField label="Rating">
          <Select
            size="sm"
            emptyOption="Any rating"
            options={[{ value: '4', label: '4 or more' }]}
          />
        </FormField>
        <FormField label="Price per night">
          <Slider range defaultValue={[50, 250]} min={0} max={300} showValue />
        </FormField>
        <FormField label="Guests">
          <Select size="sm" emptyOption="Any" options={[{ value: '2', label: '2' }]} />
        </FormField>
      </FilterBar>,
      { container: host },
    )
    const tops = ['Rating', 'Price per night', 'Guests'].map((label) =>
      Math.round(screen.getByText(label).getBoundingClientRect().top),
    )
    expect(new Set(tops).size, `the labels are at ${tops.join(', ')}`).toBe(1)
    host.remove()
  })

  it('keeps a date range at its own width, so it is not drawn over the next filter', () => {
    const host = fixedWidthHost(1100)
    render(
      <FilterBar isFiltered={false} onClear={() => {}} fold="narrow">
        <FormField label="Dates">
          <DateRangePicker />
        </FormField>
        <FormField label="Price">
          <Slider defaultValue={40} />
        </FormField>
      </FilterBar>,
      { container: host },
    )
    const bar = host.firstElementChild as HTMLElement
    const [dates, price] = [
      ...(bar.firstElementChild?.firstElementChild?.children ?? []),
    ] as HTMLElement[]
    const field = dates?.querySelector('[role="group"]') as HTMLElement
    expect(field.scrollWidth, 'the dates overflow their field').toBeLessThanOrEqual(
      field.clientWidth,
    )
    expect(field.getBoundingClientRect().right).toBeLessThanOrEqual(
      (price as HTMLElement).getBoundingClientRect().left,
    )
    host.remove()
  })

  it('keeps a SegmentedControl at its own width, so no option is cut short', () => {
    const host = fixedWidthHost(1100)
    render(
      <FilterBar isFiltered={false} onClear={() => {}} fold="narrow">
        <Select
          size="sm"
          aria-label="Company"
          emptyOption="Any company"
          options={[{ value: 'northwind', label: 'Northwind' }]}
        />
        <SegmentedControl
          size="sm"
          label="Show"
          options={[
            { value: 'all', label: 'Everyone' },
            { value: 'work', label: 'Work' },
            { value: 'personal', label: 'Personal' },
            { value: 'favourites', label: 'Favourites' },
          ]}
        />
      </FilterBar>,
      { container: host },
    )
    const bar = host.firstElementChild as HTMLElement
    const filters = [...(bar.firstElementChild?.firstElementChild?.children ?? [])] as HTMLElement[]
    expect(lines(filters), 'the filters did not share the row').toBe(1)
    for (const option of screen.getAllByRole('radio')) {
      const words = option.lastElementChild as HTMLElement
      expect(words.scrollWidth, `${option.textContent ?? ''} is cut short`).toBeLessThanOrEqual(
        words.clientWidth,
      )
    }
    // A track narrower than its labels keeps each label whole and pans. At its own width the
    // track does not pan.
    const track = screen.getByRole('radiogroup', { name: 'Show' })
    expect(track.scrollWidth).toBeLessThanOrEqual(track.clientWidth)
    host.remove()
  })

  it('takes its words one at a time, each key left out keeping its default', () => {
    const { host } = folded(340, { messages: { filters: 'Filtres' } })
    expect(screen.getByRole('button', { name: 'Filtres' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeTruthy()
    expect(screen.getByText('4 of 27 results')).toBeTruthy()
    host.remove()
  })
})

interface Row {
  id: string
  subject: string
  minutes: number
}
interface Row {
  id: string
  subject: string
  minutes: number
}

describe('DataTable', () => {
  const DATA: Row[] = [
    { id: 'a', subject: 'Webhook retries', minutes: 4 },
    { id: 'b', subject: 'SSO loop', minutes: 26 },
    { id: 'c', subject: 'Empty CSV', minutes: 91 },
  ]

  const COLUMNS: DataTableColumn<Row>[] = [
    { key: 'subject', header: 'Ticket', sortable: true },
    { key: 'minutes', header: 'Updated', numeric: true, sortable: true },
  ]

  function table(props: Partial<DataTableProps<Row>> = {}) {
    render(
      <DataTable
        columns={COLUMNS}
        data={DATA}
        getRowId={(row) => row.id}
        label="Tickets"
        emptyState={{ title: 'Nothing here', description: 'Try a wider filter.' }}
        {...props}
      />,
    )
  }

  /*
   * The grid model (`structure/grid-keyboard.ts`). DataTable owns every cell, the
   * only case where taking the arrow keys is worth it. Table's suite tests the
   * mechanism; this checks that DataTable turns it on and that selection becomes
   * semantic.
   */
  it('is a grid, and declares that its rows can be selected in bulk', () => {
    table({ selection: new Set(), onSelectionChange: vi.fn() })
    const grid = screen.getByRole('grid')
    expect(grid.getAttribute('aria-multiselectable')).toBe('true')

    // Without selection there is nothing to be multiselectable about.
    cleanup()
    table()
    expect(screen.getByRole('grid').hasAttribute('aria-multiselectable')).toBe(false)
  })

  it('exposes selection to screen readers', () => {
    table({ selection: new Set(['a']), onSelectionChange: vi.fn() })
    const rows = screen.getAllByRole('row').slice(1)
    expect(rows[0]?.getAttribute('aria-selected')).toBe('true')
    // Not omitted: in a grid *with* a selection, "not selected" is information.
    expect(rows[1]?.getAttribute('aria-selected')).toBe('false')
  })

  it('gives the whole table one tab stop, not one per row', () => {
    table({ selection: new Set(), onSelectionChange: vi.fn() })
    const stops = Array.from(screen.getByRole('grid').querySelectorAll<HTMLElement>('*')).filter(
      (node) => node.tabIndex === 0,
    )
    // Four checkboxes and two sort buttons would be six tab stops. With the grid
    // there is one, and the pagination below is one Tab away.
    expect(stops).toHaveLength(1)
  })

  it('renders a cell from the row when no renderer was given', () => {
    table()
    expect(screen.getByRole('cell', { name: 'Webhook retries' })).toBeTruthy()
    expect(screen.getByRole('cell', { name: '4' })).toBeTruthy()
  })

  it('hands a column’s cell the row’s place in data', () => {
    table({
      columns: [{ key: 'place', header: 'No.', cell: (_row, index) => `${index + 1}` }, ...COLUMNS],
    })
    const places = screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.querySelector('td')?.textContent)
    expect(places).toEqual(['1', '2', '3'])
  })

  it('leaves a press on a control in a cell to the control, and opens the row from the rest', async () => {
    const onRowClick = vi.fn()
    const onAssign = vi.fn()
    table({
      onRowClick,
      columns: [
        ...COLUMNS,
        {
          key: 'assign',
          header: 'Assign',
          cell: (row) => <Button size="sm" label={`Assign ${row.subject}`} onClick={onAssign} />,
        },
        // A menu a cell opens is drawn in the body, and React passes its presses to the row.
        {
          key: 'menu',
          header: 'More',
          cell: () => createPortal(<button type="button">Archive</button>, document.body),
        },
      ],
    })

    const assign = screen.getByRole('button', { name: 'Assign SSO loop' })
    await userEvent.click(assign)
    assign.focus()
    await userEvent.keyboard('{Enter}')
    await userEvent.click(screen.getAllByRole('button', { name: 'Archive' })[1] as HTMLElement)
    expect(onAssign).toHaveBeenCalledTimes(2)
    expect(onRowClick).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('cell', { name: 'SSO loop' }))
    expect(onRowClick).toHaveBeenCalledWith(DATA[1])
  })

  it('starts a new sort ascending and reverses the sorted column', async () => {
    const onSortChange = vi.fn()
    table({ sort: { key: 'subject', direction: 'asc' }, onSortChange })

    await userEvent.click(screen.getByRole('button', { name: /Ticket/ }))
    expect(onSortChange).toHaveBeenLastCalledWith({ key: 'subject', direction: 'desc' })

    await userEvent.click(screen.getByRole('button', { name: /Updated/ }))
    expect(onSortChange).toHaveBeenLastCalledWith({ key: 'minutes', direction: 'asc' })
  })

  it('has no selection column until selection is switched on', () => {
    table()
    expect(screen.queryByRole('checkbox')).toBeNull()

    // An *empty* set still turns selection on, because the prop's presence is
    // what counts.
    table({ selection: new Set(), onSelectionChange: vi.fn() })
    expect(screen.getAllByRole('checkbox', { name: 'Select all' })).toHaveLength(1)
  })

  it('runs the header checkbox through all three of its states', () => {
    const selectAll = () => screen.getByRole('checkbox', { name: 'Select all' })

    table({ selection: new Set(), onSelectionChange: vi.fn() })
    expect(selectAll().dataset['state']).toBe('unchecked')

    render(
      <DataTable
        columns={COLUMNS}
        data={DATA}
        getRowId={(row) => row.id}
        label="Some"
        emptyState={{ title: 'x' }}
        selection={new Set(['a'])}
        onSelectionChange={vi.fn()}
      />,
    )
    expect(screen.getAllByRole('checkbox', { name: 'Select all' })[1]?.dataset['state']).toBe(
      'indeterminate',
    )
  })

  it('selects and deselects every row from the header', async () => {
    const onSelectionChange = vi.fn()
    table({ selection: new Set(), onSelectionChange })

    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all' }))
    const next = onSelectionChange.mock.calls[0]?.[0] as ReadonlySet<string>
    expect([...next]).toEqual(['a', 'b', 'c'])
  })

  /*
   * `data` is one page and `selection` is all of it. The header reflects only
   * this page, and ids from page 1 must survive a round-trip, which is why
   * selection is controlled.
   */
  describe('across pages', () => {
    it('keeps an off-page id through a select-all round-trip', async () => {
      const onSelectionChange = vi.fn()
      table({ selection: new Set(['z']), onSelectionChange })

      await userEvent.click(screen.getByRole('checkbox', { name: 'Select all' }))
      const selected = onSelectionChange.mock.calls[0]?.[0] as ReadonlySet<string>
      expect([...selected].sort()).toEqual(['a', 'b', 'c', 'z'])

      cleanup()
      onSelectionChange.mockClear()
      table({ selection: selected, onSelectionChange })
      await userEvent.click(screen.getByRole('checkbox', { name: 'Select all' }))
      // Subtracted, not emptied: unselect-all removes only the visible page.
      expect([...(onSelectionChange.mock.calls[0]?.[0] as ReadonlySet<string>)]).toEqual(['z'])
    })

    it('does not check the header for rows on other pages', () => {
      table({ selection: new Set(['z']), onSelectionChange: vi.fn() })
      // Nothing on this page is selected, so the header is unchecked. The bar
      // still counts the whole selection, because a bulk action acts on all of it.
      expect(screen.getByRole('checkbox', { name: 'Select all' }).dataset['state']).toBe(
        'unchecked',
      )
      expect(screen.getByText('1 selected')).toBeTruthy()
    })
  })

  it('names each row checkbox through getRowLabel', () => {
    table({
      selection: new Set(),
      onSelectionChange: vi.fn(),
      getRowLabel: (row) => `Select ${row.subject}`,
    })
    expect(screen.getByRole('checkbox', { name: 'Select Webhook retries' })).toBeTruthy()
  })

  it('shows the bulk bar only while something is selected, and announces the count', () => {
    table({ selection: new Set(), onSelectionChange: vi.fn() })
    expect(screen.queryByText(/selected/)).toBeNull()

    render(
      <DataTable
        columns={COLUMNS}
        data={DATA}
        getRowId={(row) => row.id}
        label="Some"
        emptyState={{ title: 'x' }}
        selection={new Set(['a', 'b'])}
        onSelectionChange={vi.fn()}
        bulkActions={<Button variant="ghost" tone="neutral" size="sm" label="Archive" />}
      />,
    )
    const count = screen.getByText('2 selected')
    expect(count.getAttribute('aria-live')).toBe('polite')
    expect(screen.getByRole('button', { name: 'Archive' })).toBeTruthy()
  })

  it('keeps the table while loading and replaces it when empty', () => {
    // Two different states: loading shows placeholder rows, and empty replaces
    // the table with an EmptyState.
    const { container } = render(
      <DataTable
        columns={COLUMNS}
        data={[]}
        getRowId={(row) => row.id}
        label="Loading"
        emptyState={{ title: 'Nothing here' }}
        loading
      />,
    )
    const root = container.firstElementChild as HTMLElement
    expect(root.dataset['loading']).toBe('')
    expect(root.getAttribute('aria-busy')).toBe('true')
    expect(screen.getByRole('grid')).toBeTruthy()
    expect(screen.queryByText('Nothing here')).toBeNull()
  })

  it('shows the empty state when there is no data', () => {
    const { container } = render(
      <DataTable
        columns={COLUMNS}
        data={[]}
        getRowId={(row) => row.id}
        label="Empty"
        emptyState={{ title: 'Nothing here', description: 'Try a wider filter.' }}
      />,
    )
    const root = container.firstElementChild as HTMLElement
    expect(root.dataset['empty']).toBe('')
    expect(screen.getByText('Nothing here')).toBeTruthy()
    expect(screen.queryByRole('grid')).toBeNull()
  })

  it('keeps its header and its name over no rows when the page owns the empty case', () => {
    const { container } = render(
      <DataTable
        columns={COLUMNS}
        data={[]}
        getRowId={(row) => row.id}
        label="Empty"
        emptyState={null}
      />,
    )
    const root = container.firstElementChild as HTMLElement
    expect(root.hasAttribute('data-empty')).toBe(false)
    const grid = screen.getByRole('grid', { name: 'Empty' })
    expect(grid.querySelectorAll('thead th')).toHaveLength(2)
    expect(grid.querySelectorAll('tbody tr')).toHaveLength(0)
    expect(screen.queryByText('Nothing here')).toBeNull()
  })

  it('does not type-check without an empty state', () => {
    // @ts-expect-error — `emptyState` is required, because every list needs one.
    const bad: DataTableProps<Row> = {
      columns: COLUMNS,
      data: DATA,
      getRowId: (r) => r.id,
      label: 'x',
    }
    expect(bad.data).toHaveLength(3)
  })
})

/**
 * An agent sorts a DataTable through the bridge, as the spec's `agent` fence declares
 * (`design/components/data-table.md`, Agent). The table withholds nothing, so its row Checkboxes
 * and the application's pager are listed within it.
 */
describe('DataTable, for an agent', () => {
  const DATA: Row[] = [
    { id: 'a', subject: 'Webhook retries', minutes: 4 },
    { id: 'b', subject: 'SSO loop', minutes: 26 },
  ]
  const COLUMNS: DataTableColumn<Row>[] = [
    { key: 'subject', header: 'Ticket', sortable: true },
    { key: 'id', header: 'Reference' },
    { key: 'minutes', header: 'Updated', numeric: true, sortable: true },
  ]

  it('sorts by a column as its header does, and refuses a column that does not sort', async () => {
    const bridge = createAgentBridge()
    try {
      const onSortChange = vi.fn()
      render(
        <DataTable
          columns={COLUMNS}
          data={DATA}
          getRowId={(row) => row.id}
          label="Tickets"
          emptyState={{ title: 'Nothing here', description: 'Try a wider filter.' }}
          sort={{ key: 'subject', direction: 'asc' }}
          onSortChange={onSortChange}
          selection={new Set(['b'])}
          onSelectionChange={vi.fn()}
          pagination={<Pagination page={1} pageCount={3} onPageChange={vi.fn()} />}
        />,
      )
      const { members } = bridge.snapshot()
      const grid = members.find((member) => member.member === 'DataTable')
      expect(grid).toMatchObject({
        state: {
          'sort-key': 'subject',
          'sort-direction': 'asc',
          columns: [
            { id: 'subject', label: 'Ticket' },
            { id: 'id', label: 'Reference', disabled: true },
            { id: 'minutes', label: 'Updated' },
          ],
          selection: ['b'],
          expanded: [],
          loading: false,
        },
      })
      // The row Checkboxes and the pager are members of their own, within the table.
      const within = members.filter((member) => member.within === grid?.id)
      expect(within.map((member) => member.member)).toEqual([
        'Checkbox',
        'Checkbox',
        'Checkbox',
        'Pagination',
      ])

      const down = await bridge.act([{ id: grid?.id, action: 'sort-descending', value: 'subject' }])
      expect(down.results[0]).toMatchObject({ ok: true })
      expect(onSortChange).toHaveBeenLastCalledWith({ key: 'subject', direction: 'desc' })

      // The column is sorted ascending already, so nothing is asked for.
      await bridge.act([{ id: grid?.id, action: 'sort-ascending', value: 'subject' }])
      expect(onSortChange).toHaveBeenCalledTimes(1)

      const refused = await bridge.act([{ id: grid?.id, action: 'sort-ascending', value: 'id' }])
      expect(refused.results[0]).toMatchObject({ ok: false, error: { code: 'invalid-value' } })
      expect(onSortChange).toHaveBeenCalledTimes(1)
    } finally {
      bridge.dispose()
    }
  })
})

/**
 * DataTable's own toolbar rows (`docs/layout.md`).
 *
 * The bulk bar and the pager follow the toolbar rule: they wrap, and below
 * `36rem` each cluster takes a full line. The container is the assembly, not the
 * window, because a narrow dashboard column is as cramped on a 27-inch monitor
 * as on a phone.
 */
describe('DataTable: the toolbar rows in their container', () => {
  const DATA: Row[] = [
    { id: 'a', subject: 'Webhook retries', minutes: 4 },
    { id: 'b', subject: 'SSO loop', minutes: 26 },
  ]

  const COLUMNS: DataTableColumn<Row>[] = [
    { key: 'subject', header: 'Ticket' },
    { key: 'minutes', header: 'Updated', numeric: true },
  ]

  function tableIn(width: number, props: Partial<DataTableProps<Row>> = {}) {
    const host = fixedWidthHost(width)
    render(
      <DataTable
        columns={COLUMNS}
        data={DATA}
        getRowId={(row) => row.id}
        label="Tickets"
        emptyState={{ title: 'Nothing here', description: 'Try a wider filter.' }}
        selection={new Set(['a', 'b'])}
        onSelectionChange={vi.fn()}
        bulkActions={
          <>
            <Button size="sm" variant="ghost" tone="neutral" label="Assign" />
            <Button size="sm" variant="soft" tone="danger" label="Close" />
          </>
        }
        {...props}
      />,
      { container: host },
    )
    const row = screen.getByText('2 selected').parentElement as HTMLElement
    return { host, row, clusters: [...row.children] as HTMLElement[] }
  }

  it('wraps the bulk bar, with one gap for both axes', () => {
    const { host, row } = tableIn(400)
    const style = getComputedStyle(row)
    expect(style.flexWrap).toBe('wrap')
    expect(style.rowGap).toBe(style.columnGap)
    host.remove()
  })

  it('gives the count and the actions a line each below 36rem', () => {
    const { host, row, clusters } = tableIn(400)
    expect(clusters).toHaveLength(2)
    expect(lines(clusters)).toBe(2)

    // Full width, so the actions form their own row rather than trailing the
    // count above them.
    const inner = row.getBoundingClientRect().width
    for (const cluster of clusters) {
      expect(cluster.getBoundingClientRect().width).toBeCloseTo(inner, 0)
    }
    host.remove()
  })

  it('keeps the count and actions on one line in a wide container', () => {
    const { host, clusters } = tableIn(900)
    expect(lines(clusters)).toBe(1)
    host.remove()
  })

  it('keeps the whole assembly inside its container at phone width', () => {
    // The phone-width requirement, as a unit test: nothing (bar, table or pager)
    // overflows its container.
    const { host } = tableIn(360, {
      pagination: <Pagination page={4} pageCount={9} onPageChange={vi.fn()} />,
    })
    const root = host.firstElementChild as HTMLElement
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth + 1)
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    host.remove()
  })

  it('stands the bulk bar and the pager the pane inset in from its edge, and nothing in a Card', () => {
    // The table's edge cells stand the pane inset in, so the pager's words end where the last
    // column's do. A Card's inset is already around the assembly, so the frame inset is nothing.
    const pagination = <Pagination page={4} pageCount={9} onPageChange={vi.fn()} />
    const inset = Number.parseFloat(tokenLength('--pm-inset-pane'))
    const near = (value: number, length: number) =>
      expect(Math.abs(value - length)).toBeLessThanOrEqual(0.5)

    for (const [frame, wrap] of [
      [inset, (node: React.ReactElement) => node],
      [0, (node: React.ReactElement) => <Card>{node}</Card>],
    ] as const) {
      const host = fixedWidthHost(900)
      render(
        wrap(
          <DataTable
            columns={COLUMNS}
            data={DATA}
            getRowId={(row) => row.id}
            label="Tickets"
            emptyState={{ title: 'Nothing here', description: 'Try a wider filter.' }}
            selection={new Set(['a'])}
            onSelectionChange={vi.fn()}
            pagination={pagination}
          />,
        ),
        { container: host },
      )
      const root = host.querySelector('[data-member="data-table"]') as HTMLElement
      const edge = root.getBoundingClientRect()
      const bulk = root.firstElementChild as HTMLElement
      const bar = bulk.getBoundingClientRect()
      near(bar.left - edge.left, frame)
      near(edge.right - bar.right, frame)
      // The bar slides in from below as it enters, so the room above it is read from its margin.
      near(Number.parseFloat(getComputedStyle(bulk).marginTop), frame)

      const pager = getComputedStyle(root.lastElementChild as HTMLElement)
      expect(pager.paddingTop).toBe(tokenLength('--pm-space-4'))
      for (const side of [pager.paddingLeft, pager.paddingRight, pager.paddingBottom]) {
        near(Number.parseFloat(side), frame)
      }
      const nav = screen.getByRole('navigation').getBoundingClientRect()
      near(edge.right - nav.right, frame)
      host.remove()
    }
  })
})
