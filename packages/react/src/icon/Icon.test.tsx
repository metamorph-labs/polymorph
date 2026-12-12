import { brandIconLaw } from '@polymorph/conformance/icon-brand'
import { expectWarnings } from '@polymorph/conformance/warnings'
import { mirrorIconLaw } from '@polymorph/conformance/icon-mirror'
import { unknownIconLaw } from '@polymorph/conformance/icon-unknown'
import { defineIcons, leftOutIcons, type IconDrawing, type IconRole } from '@polymorph/engine'
import { installTestTheme, resetIcons } from '@polymorph/engine/testing'
import { render } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '../conventions/props'
import { Icon, type IconProps } from './Icon'

const svg = (container: HTMLElement) => container.querySelector('svg')

// The size and stroke checks read tokens, so they resolve through a real theme
// instead of comparing against a hardcoded pixel value.
beforeAll(installTestTheme)

describe('Icon', () => {
  it('has no style escape hatch in its public props', () => {
    // Fails at `pnpm typecheck`, before any call site tries to use one.
    assertGoverned<IconProps>(true)
  })

  it('is decorative by default and meaningful only when labelled', () => {
    const plain = render(<Icon name="add" />)
    expect(svg(plain.container)?.getAttribute('aria-hidden')).toBe('true')
    expect(svg(plain.container)?.getAttribute('role')).toBeNull()

    const labelled = render(<Icon name="warning" label="Warning" />)
    expect(svg(labelled.container)?.getAttribute('role')).toBe('img')
    expect(svg(labelled.container)?.getAttribute('aria-label')).toBe('Warning')
    expect(svg(labelled.container)?.getAttribute('aria-hidden')).toBeNull()
  })

  it('takes its size from the token, not from lucide’s 24px attribute', () => {
    const { container } = render(
      <>
        <Icon name="add" size="sm" />
        <Icon name="add" size="md" />
        <Icon name="add" size="lg" />
      </>,
    )
    const [sm, md, lg] = [...container.querySelectorAll('svg')].map(
      (node) => getComputedStyle(node).width,
    )
    expect(sm).not.toBe('24px')
    expect(parseFloat(sm ?? '0')).toBeLessThan(parseFloat(md ?? '0'))
    expect(parseFloat(md ?? '0')).toBeLessThan(parseFloat(lg ?? '0'))
  })

  it('takes its stroke width from the token, overriding the presentation attribute', () => {
    const { container } = render(<Icon name="add" />)
    const node = svg(container)
    expect(node?.getAttribute('stroke-width')).toBe('2')
    expect(getComputedStyle(node as Element).strokeWidth).not.toBe('2')
  })

  it('inherits currentColor from its context instead of setting a colour', () => {
    const host = document.createElement('div')
    host.style.color = 'rgb(1, 2, 3)'
    document.body.append(host)
    render(<Icon name="error" label="Error" />, { container: host })

    const node = host.querySelector('svg') as SVGElement
    expect(node.getAttribute('stroke')).toBe('currentColor')
    expect(getComputedStyle(node).stroke).toBe('rgb(1, 2, 3)')

    host.remove()
  })

  it('is not focusable', () => {
    const { container } = render(<Icon name="add" />)
    expect(svg(container)?.getAttribute('focusable')).toBe('false')
  })

  it('records the rendered role in data-icon, for the gallery and for tests', () => {
    const { container } = render(<Icon name="sort-desc" />)
    expect(svg(container)?.getAttribute('data-icon')).toBe('sort-desc')
  })
})

// A name that is not a role, which reaches the gateway only around the types.
unknownIconLaw({
  shell: 'React',
  mount(name) {
    render(<Icon name={name as IconRole} />)
    return Promise.resolve()
  },
})

// A product's brand set, which the gateway reads as it renders: React registers it before the
// first render (`design/icons.md`, rule 6).
brandIconLaw({
  shell: 'React',
  mount(name) {
    render(<Icon name={name as IconRole} />)
    return Promise.resolve()
  },
})

// A right-to-left layout, in which a role that points along the line is drawn mirrored.
mirrorIconLaw({
  shell: 'React',
  mount(name) {
    render(<Icon name={name as IconRole} />)
    return Promise.resolve()
  },
})

/**
 * A server render. The gateway reads the brand set as it renders and takes no hook, so the
 * server's markup holds the brand's drawing, and the browser's first render matches it where
 * the browser registered the same set before it hydrates. `pnpm gate:next` proves the same in a
 * Next.js application, for a server component and a client member.
 */
describe('a brand icon rendered on a server', () => {
  const SET: Record<string, IconDrawing> = {
    search: [['circle', { cx: '13.5', cy: '10.5', r: '6.5' }]],
    damson: [['path', { d: 'M12 8V4.5' }]],
  }
  const app = (
    <>
      <Icon name="search" />
      <Icon name={'damson' as IconRole} label="Damson" />
    </>
  )

  /** Hydrates `html` with `app`, and returns what React reported and the markup it left. */
  async function hydrate(html: string) {
    const host = document.createElement('div')
    host.innerHTML = html
    document.body.append(host)
    const reported: string[] = []
    const error = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      reported.push(args.map(String).join(' '))
    })
    const root = hydrateRoot(host, app, {
      onRecoverableError: (caught) => reported.push(String(caught)),
    })
    await new Promise((resolve) => setTimeout(resolve, 100))
    const markup = host.innerHTML
    root.unmount()
    host.remove()
    error.mockRestore()
    return { reported, markup }
  }

  afterEach(resetIcons)

  it('is in the server’s markup, and hydrates with no mismatch', async () => {
    defineIcons(SET)
    const html = renderToString(app)
    expect(html).toContain('<circle cx="13.5" cy="10.5" r="6.5"')
    expect(html).toContain('<path d="M12 8V4.5"')
    // lucide's search glyph is not drawn beside the brand's.
    expect(html.match(/<circle/g)).toHaveLength(1)

    const { reported, markup } = await hydrate(html)
    expect(reported).toEqual([])
    expect(markup).toBe(html)
  })

  it('reports a mismatch where the browser has not registered the set the server drew with', async () => {
    defineIcons(SET)
    const html = renderToString(app)
    resetIcons()
    // The unknown-name warning for `damson` is the development build's, and is not the mismatch.
    expectWarnings(['Icon: "damson" is not an icon role'])
    const { reported } = await hydrate(html)
    expect(reported.some((message) => /hydrat/i.test(message))).toBe(true)
  })

  /**
   * A build may leave a role's drawing out of the browser's table and never out of the server's
   * (`@polymorph/engine/vite`). The brand set stands in for the server's whole table here: the
   * server holds the drawing, and the browser fetches it.
   */
  describe('with a role the browser’s build left out of its table', () => {
    const ORCHARD: IconDrawing = [
      ['path', { d: 'M12 21V9' }],
      ['circle', { cx: '12', cy: '6', r: '3' }],
    ]
    const late = <Icon name={'orchard' as IconRole} label="Orchard" />

    it('keeps the server’s drawing while its own is fetched, draws it after, and reports no mismatch', async () => {
      // `orchard` stands in for a role, and the browser's set does not name it, so a development
      // build says it is not one.
      expectWarnings(['Icon: "orchard" is not an icon role'])
      defineIcons({ orchard: ORCHARD })
      const html = renderToString(late)
      expect(html).toContain('<path d="M12 21V9"')
      resetIcons()
      let arrive: (icons: Record<string, IconDrawing>) => void = () => {}
      leftOutIcons(() => new Promise((resolve) => (arrive = resolve)))

      const host = document.createElement('div')
      host.innerHTML = html
      document.body.append(host)
      const served = host.querySelector('svg')?.innerHTML
      const reported: string[] = []
      const said = (...args: unknown[]) => void reported.push(args.map(String).join(' '))
      const error = vi.spyOn(console, 'error').mockImplementation(said)
      const root = hydrateRoot(host, late, {
        onRecoverableError: (caught) => reported.push(String(caught)),
      })
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(reported).toEqual([])
      // Before the fetch: the server's elements, untouched.
      expect(host.querySelector('svg')?.innerHTML).toBe(served)
      expect(host.querySelectorAll('svg')).toHaveLength(1)

      arrive({ orchard: ORCHARD })
      await vi.waitFor(() => expect(host.querySelector('svg[data-icon]')?.children).toHaveLength(2))
      await new Promise((resolve) => setTimeout(resolve, 50))
      // After it: the gateway's own drawing, once, in the same place.
      expect(host.querySelectorAll('svg')).toHaveLength(1)
      expect(host.innerHTML).toBe(html)
      expect(reported.filter((message) => !message.includes('"orchard"'))).toEqual([])
      expect(reported.some((message) => /hydrat|mismatch/i.test(message))).toBe(false)

      root.unmount()
      host.remove()
      error.mockRestore()
    })

    it('keeps the server’s drawing where the fetch fails', async () => {
      defineIcons({ orchard: ORCHARD })
      const html = renderToString(late)
      resetIcons()
      leftOutIcons(() => Promise.reject(new Error('offline')))

      const host = document.createElement('div')
      host.innerHTML = html
      document.body.append(host)
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      const root = hydrateRoot(host, late)
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(host.querySelector('svg')?.children).toHaveLength(2)
      expect(error.mock.calls.filter(([said]) => /hydrat|mismatch/i.test(String(said)))).toEqual([])

      root.unmount()
      host.remove()
      error.mockRestore()
    })

    it('draws nothing until the fetch on a page no server rendered, and the drawing after', async () => {
      let arrive: (icons: Record<string, IconDrawing>) => void = () => {}
      leftOutIcons(() => new Promise((resolve) => (arrive = resolve)))
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { container } = render(late)
      expect(container.querySelector('svg')?.children).toHaveLength(0)
      arrive({ orchard: ORCHARD })
      await vi.waitFor(() => expect(container.querySelector('svg')?.children).toHaveLength(2))
      warn.mockRestore()
    })
  })
})
