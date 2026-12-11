import { render, screen } from '@testing-library/react'
import { beforeAll, describe, expect, it } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { installTestTheme } from '@polymorph/engine/testing'
import { SourceList, type SourceListProps } from './SourceList'
import { SOURCES } from './source-list.states'

/**
 * SourceList, in a real browser.
 *
 * The tests check two things. The list is one ordered list of the sources in
 * the given order, each reachable through exactly one link. The visible number
 * is hidden, so it does not repeat the number the list already announces.
 */

beforeAll(installTestTheme)

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<SourceListProps>(true)
  })
})

describe('a source with no address', () => {
  it('draws its title as text, beside the sources that are links', () => {
    render(
      <SourceList
        label="Sources"
        sources={[SOURCES[0] as (typeof SOURCES)[number], { title: 'Retry policy (uploaded PDF)' }]}
      />,
    )
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.getByText('Retry policy (uploaded PDF)').closest('a')).toBeNull()
  })
})

describe('a source content wrote', () => {
  it('draws a source whose address the rule refuses as its title, with no link', () => {
    render(
      <SourceList
        label="Sources"
        sources={[
          { title: 'A script', href: 'javascript:alert(1)' },
          { title: 'Another host', href: '//tracker.example.net/a' },
          { title: 'The guide', href: ' https://docs.example.org/guide ' },
        ]}
      />,
    )
    const links = screen.getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      'https://docs.example.org/guide',
    ])
    expect(screen.getByText('A script').closest('a')).toBeNull()
    expect(screen.getByText('Another host').closest('a')).toBeNull()
  })

  it('shows the host its link opens when the source names another domain', () => {
    render(
      <SourceList
        label="Sources"
        sources={[
          { title: 'Agrees', href: 'https://www.docs.example.org/a', domain: 'example.org' },
          { title: 'Disagrees', href: 'https://elsewhere.example.net/b', domain: 'example.org' },
        ]}
      />,
    )
    const domains = [...document.querySelectorAll('li')].map((row) => row.textContent ?? '')
    expect(domains[0]).toContain('example.org')
    expect(domains[1]).toContain('elsewhere.example.net')
    expect(domains[1]).not.toMatch(/(?<!elsewhere\.)example\.org/)
  })
})

describe('the list', () => {
  it('is one named ordered list, in the given order', () => {
    render(<SourceList sources={SOURCES} label="Sources" />)
    expect(screen.getByRole('region', { name: 'Sources' })).toBeTruthy()
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(items.map((item) => item.querySelector('a')?.textContent)).toEqual([
      'Webhook delivery and retries',
      'Idempotency keys',
      'Incident 2026-08-14: duplicate promo codes on retry',
    ])
  })

  it('gives every source exactly one link, on the title', () => {
    render(<SourceList sources={SOURCES} label="Sources" />)
    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(3)
    expect(links[0]?.getAttribute('href')).toBe(SOURCES[0]?.href)
    expect(links[0]?.getAttribute('target')).toBe('_blank')
  })

  it('hides the visible number, because the list already announces it', () => {
    render(<SourceList sources={SOURCES} label="Sources" />)
    const [first] = screen.getAllByRole('listitem')
    const index = first?.firstElementChild as HTMLElement
    expect(index.textContent).toBe('1')
    expect(index.getAttribute('aria-hidden')).toBe('true')
  })

  it('renders nothing at all with no sources', () => {
    const { container } = render(<SourceList sources={[]} label="Sources" />)
    expect(container.firstElementChild).toBeNull()
  })
})
