import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { fixedWidthHost, installTestTheme } from '@polymorph/engine/testing'
import { tokenColor, tokenLength } from '../controls/token-probe'
import { PricingTable, type PricingPlan, type PricingTableProps } from './PricingTable'

/**
 * PricingTable: a named list of plans, each read down, whose prices, feature
 * lists and actions line up across the plans side by side.
 *
 * What needs a browser: where the parts of plans with copy of different
 * lengths land, which is the subgrid; how many plans a container's width puts
 * side by side; and the featured plan's edge, read from the tokens.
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

const PLANS: PricingPlan[] = [
  {
    id: 'free',
    name: 'Free',
    price: '$0',
    description: 'For one person.',
    features: [{ label: 'Three projects' }, { label: 'Single sign-on', included: false }],
    action: { label: 'Start', onSelect: () => {} },
  },
  {
    id: 'team',
    name: 'Team',
    price: '$12',
    period: 'per seat per month',
    description: 'For a team that ships together, with the room it needs to grow into.',
    features: [
      { label: 'Unlimited projects' },
      { label: 'Priority support' },
      { label: 'Version history' },
      { label: 'Single sign-on', included: false },
    ],
    action: { label: 'Start a trial', onSelect: () => {} },
    featured: true,
    badge: 'Most popular',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 'Custom',
    features: [{ label: 'Single sign-on' }],
    action: { label: 'Contact sales', href: '/sales' },
  },
]

/** The plans' list items, in order: the list's own children, not the feature lines inside them. */
const plans = (): HTMLElement[] =>
  Array.from(screen.getByRole('list', { name: 'Plans' }).children) as HTMLElement[]

/** The top of each plan's part found by `pick`, rounded to the pixel. */
function tops(pick: (plan: HTMLElement) => Element | null): number[] {
  return plans().map((plan) => Math.round(pick(plan)?.getBoundingClientRect().top ?? -1))
}

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<PricingTableProps>(true)
  })
})

describe('PricingTable', () => {
  it('is a list named by `label`, with one item per plan in the order given', () => {
    render(<PricingTable plans={PLANS} label="Plans" />)
    expect(plans()).toHaveLength(3)
    expect(screen.getAllByRole('heading').map((name) => name.textContent)).toEqual([
      'Free',
      'Team',
      'Enterprise',
    ])
  })

  it('draws each name as a heading at the level the caller sets, level 2 by default', () => {
    const { unmount } = render(<PricingTable plans={PLANS} label="Plans" />)
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3)
    unmount()
    render(<PricingTable plans={PLANS} label="Plans" headingLevel={3} />)
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3)
  })

  it('renders nothing for no plans', () => {
    const { container } = render(<PricingTable plans={[]} label="Plans" />)
    expect(container.innerHTML).toBe('')
  })

  it('renders no element for a part a plan leaves out', () => {
    render(<PricingTable plans={[{ id: 'basic', name: 'Basic', price: '$5' }]} label="Plans" />)
    const [plan] = plans()
    // The head and the price, and nothing for the description, the list or the action.
    expect(plan?.children).toHaveLength(2)
    expect(within(plan as HTMLElement).queryByRole('button')).toBeNull()
  })
})

describe('the featured plan', () => {
  it('is marked by an accent edge, a solid action and its badge, not by colour alone', () => {
    render(<PricingTable plans={PLANS} label="Plans" />)
    const [free, team] = plans() as [HTMLElement, HTMLElement]

    expect(team.hasAttribute('data-featured')).toBe(true)
    expect(free.hasAttribute('data-featured')).toBe(false)
    expect(getComputedStyle(team).borderTopColor).toBe(tokenColor('--pm-accent-bg'))
    expect(within(team).getByText('Most popular')).toBeTruthy()

    // The fill is the non-colour signal: solid against outline.
    expect(within(team).getByRole('button').getAttribute('data-variant')).toBe('solid')
    expect(within(free).getByRole('button').getAttribute('data-variant')).toBe('outline')
  })

  it('keeps its box the other plans’ size, so the rows still line up', () => {
    render(<PricingTable plans={PLANS} label="Plans" />, { container: host(60) })
    const [free, team] = plans() as [HTMLElement, HTMLElement]
    expect(getComputedStyle(team).borderTopWidth).toBe(getComputedStyle(free).borderTopWidth)
  })

  it('stays where the caller put it when the plans stack, so the reading order holds', () => {
    render(<PricingTable plans={PLANS} label="Plans" />, { container: host(20) })
    const [free, team, enterprise] = plans() as [HTMLElement, HTMLElement, HTMLElement]
    const top = (element: HTMLElement) => element.getBoundingClientRect().top
    expect(top(free)).toBeLessThan(top(team))
    expect(top(team)).toBeLessThan(top(enterprise))
  })
})

describe('a line a plan lacks', () => {
  it('is read with its words, not only shown with a mark', () => {
    render(<PricingTable plans={PLANS} label="Plans" />)
    const [free] = plans() as [HTMLElement]
    const lacking = within(free).getByText('Single sign-on').closest('li') as HTMLElement
    expect(lacking.hasAttribute('data-excluded')).toBe(true)
    expect(within(lacking).getByRole('img', { name: 'Not included' })).toBeTruthy()
    expect(getComputedStyle(lacking).color).toBe(tokenColor('--pm-text-muted'))

    // An included line's mark is decorative.
    const included = within(free).getByText('Three projects').closest('li') as HTMLElement
    expect(within(included).queryByRole('img')).toBeNull()
  })

  it('takes the product’s words for “Not included”', () => {
    render(<PricingTable plans={PLANS} label="Plans" excludedLabel="Non inclus" />)
    expect(screen.getAllByRole('img', { name: 'Non inclus' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('img', { name: 'Not included' })).toBeNull()
  })
})

describe('the rows line up across the plans', () => {
  it('starts every price on one line when the descriptions differ in length', () => {
    render(<PricingTable plans={PLANS} label="Plans" />, { container: host(60) })
    expect(new Set(tops((plan) => plan.querySelector('p:has(> span)'))).size).toBe(1)
  })

  it('starts every action on one line when the feature lists differ in length', () => {
    render(<PricingTable plans={PLANS} label="Plans" />, { container: host(60) })
    expect(new Set(tops((plan) => plan.querySelector('button, a'))).size).toBe(1)
  })

  it('leaves no room for a part no plan has', () => {
    const bare: PricingPlan[] = [
      { id: 'a', name: 'A', price: '$1', action: { label: 'Choose A', onSelect: () => {} } },
      { id: 'b', name: 'B', price: '$2', action: { label: 'Choose B', onSelect: () => {} } },
    ]
    render(<PricingTable plans={bare} label="Plans" />, { container: host(40) })
    const [plan] = plans() as [HTMLElement]
    const head = plan.firstElementChild as HTMLElement
    const price = plan.children[1]?.firstElementChild as HTMLElement
    // The price follows the head by its own room, with nothing for the missing description.
    expect(price.getBoundingClientRect().top - head.getBoundingClientRect().bottom).toBe(
      Number.parseFloat(tokenLength('--pm-space-5')),
    )
  })
})

describe('the price', () => {
  it('is a figure: one line, stepped down to fit a narrow plan, never wider than it', async () => {
    const long: PricingPlan[] = [{ id: 'a', name: 'A', price: '¥1,234,567,890', period: 'a year' }]
    render(<PricingTable plans={long} label="Plans" />, { container: host(14) })
    const amount = screen.getByText('¥1,234,567,890')
    await expect.poll(() => amount.dataset['fit']).not.toBe('3xl')
    const lineBox = Number.parseFloat(getComputedStyle(amount).lineHeight)
    expect(amount.getBoundingClientRect().height).toBeLessThanOrEqual(lineBox + 0.5)
    expect(amount.scrollWidth).toBeLessThanOrEqual(amount.clientWidth)
  })

  it('keeps the largest step where the plan has room', async () => {
    render(<PricingTable plans={PLANS} label="Plans" />, { container: host(60) })
    const amount = screen.getByText('$12')
    await expect.poll(() => amount.dataset['fit']).toBe('3xl')
  })
})

describe('the columns', () => {
  const across = () => new Set(tops((plan) => plan)).size

  it('puts three plans side by side where each has 15rem', () => {
    render(<PricingTable plans={PLANS} label="Plans" />, { container: host(48) })
    expect(across()).toBe(1)
  })

  it('stacks three plans below that, never two and one', () => {
    render(<PricingTable plans={PLANS} label="Plans" />, { container: host(40) })
    expect(across()).toBe(3)
  })

  it('draws four plans two by two in the middle band', () => {
    const four = [...PLANS, { ...(PLANS[0] as PricingPlan), id: 'more', name: 'More' }]
    render(<PricingTable plans={four} label="Plans" />, { container: host(40) })
    expect(across()).toBe(2)
  })

  it('puts the room between stacked plans as a margin, and none above the first', () => {
    render(<PricingTable plans={PLANS} label="Plans" />, { container: host(20) })
    const [free, team] = plans() as [HTMLElement, HTMLElement]
    expect(team.getBoundingClientRect().top - free.getBoundingClientRect().bottom).toBe(
      Number.parseFloat(tokenLength('--pm-space-5')),
    )
    expect(free.getBoundingClientRect().top).toBe(
      screen.getByRole('list', { name: 'Plans' }).getBoundingClientRect().top,
    )
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    )
  })
})

describe('the action', () => {
  it('calls `onSelect` when its Button is pressed', () => {
    const select = vi.fn()
    const one: PricingPlan[] = [
      { id: 'a', name: 'A', price: '$1', action: { label: 'Choose A', onSelect: select } },
    ]
    render(<PricingTable plans={one} label="Plans" />)
    fireEvent.click(screen.getByRole('button', { name: 'Choose A' }))
    expect(select).toHaveBeenCalledOnce()
  })

  it('is a link with `href`, and hands a click that would navigate this tab to `onNavigate`', () => {
    const navigate = vi.fn()
    render(<PricingTable plans={PLANS} label="Plans" onNavigate={navigate} />)
    const link = screen.getByRole('link', { name: 'Contact sales' })
    expect(link.getAttribute('href')).toBe('/sales')
    expect(fireEvent.click(link)).toBe(false)
    expect(navigate).toHaveBeenCalledWith('/sales')
  })

  it('fills the plan’s width', () => {
    render(<PricingTable plans={PLANS} label="Plans" />, { container: host(60) })
    const [free] = plans() as [HTMLElement]
    const button = within(free).getByRole('button')
    const inset = Number.parseFloat(getComputedStyle(free).paddingLeft)
    const border = Number.parseFloat(getComputedStyle(free).borderLeftWidth)
    expect(Math.round(button.getBoundingClientRect().width)).toBe(
      Math.round(free.getBoundingClientRect().width - 2 * (inset + border)),
    )
  })
})
