import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { PolyElement, restore } from '@polymorph/elements'
import { installTestTheme } from '@polymorph/engine/testing'

import '../controls/Button'
import '../controls/Input'
import '../overlays/Tabs'
import '../overlays/TabsContent'
import '../structure/Badge'
import '../structure/Card'
import { mount } from '../mount'

/**
 * An element a server prerendered (`polymorph prerender`), as the browser
 * takes it over.
 *
 * Its children are its member's rendering as the server wrote it, and its
 * `data-poly-authored` attribute holds the children the page wrote. Its member
 * renders from the children the attribute holds and its rendering takes the
 * place of the server's; the attributes the server kept beside it
 * (`data-poly-held-<name>`) are read as the props the page wrote. An element
 * inside the server's rendering is part of it, and renders only with the
 * element around it. `restore` puts the server's markup back, and a page that
 * replaces the element's children has the member render from them.
 *
 * The markup here is written as the prerenderer writes it, around a rendering
 * that is not the member's, so a test sees which one the page shows. What the
 * prerenderer writes for each member, and that a browser draws it at the box
 * the member draws, is held by `packages/elements-ui/prerender.test.ts` and
 * the static-page check (`scripts/gate-no-build.mjs`).
 */

beforeAll(installTestTheme)

/** Text as an attribute's value holds it. */
const quoted = (html: string) => html.replace(/&/g, '&amp;').replace(/"/g, '&quot;')

/**
 * An element as the prerenderer writes it: the page's children in the attribute, and the
 * rendering inside, after the comment that marks it as one.
 */
const prerendered = (tag: string, attributes: string, authored: string, rendering: string) =>
  `<${tag}${attributes} data-poly-prerendered data-poly-authored="${quoted(authored)}"><!--poly-rendering-->${rendering}</${tag}>`

/** The markup as a browser serialises it once it has parsed it. */
function parsed(html: string): string {
  const template = document.createElement('template')
  template.innerHTML = html
  return template.innerHTML
}

/** Each render of a member while `act` runs. */
async function renders(act: () => Promise<unknown>): Promise<string[]> {
  const seen: string[] = []
  const stop = PolyElement.observe((element, event) => {
    if (event === 'render') seen.push(element.localName)
  })
  try {
    await act()
  } finally {
    stop()
  }
  return seen
}

describe('an element a server prerendered', () => {
  it('renders its member from the children the page wrote, in place of the server’s rendering', async () => {
    const children = '<poly-badge>One</poly-badge><poly-button label="Go"></poly-button>'
    let host: HTMLElement | undefined
    const seen = await renders(async () => {
      ;({ host } = await mount({
        name: 'card',
        html: prerendered(
          'poly-card',
          '',
          children,
          '<div data-server>One <button>Go</button></div>',
        ),
      }))
    })
    const card = host?.querySelector('poly-card') as HTMLElement
    expect(card.querySelector('[data-server]')).toBeNull()
    const root = card.firstElementChild as HTMLElement
    expect(root.getAttribute('data-member')).toBe('card')
    expect(root.querySelector('[data-member="badge"]')?.textContent).toBe('One')
    expect(root.querySelector('button[data-member="button"]')?.textContent).toBe('Go')
    // The elements in its slots render inside its member, as the elements a page wrote do.
    const written = await renders(() =>
      mount({ name: 'written', html: `<poly-card>${children}</poly-card>` }),
    )
    expect(seen).toEqual(written)
  })

  it('renders an element the page wrote in it inside its member, which the element needs', async () => {
    // A tab's content renders only inside its Tabs, which it reads as the member around it.
    const { host } = await mount({
      name: 'tabs',
      html: prerendered(
        'poly-tabs',
        ` tabs='[{"value":"open","label":"Open"},{"value":"solved","label":"Solved"}]'`,
        '<poly-tabs-content value="open"><p>Waiting.</p></poly-tabs-content>' +
          '<poly-tabs-content value="solved"><p>Closed.</p></poly-tabs-content>',
        '<div data-server>Open Solved Waiting.</div>',
      ),
    })
    expect(host.querySelector('[data-server]')).toBeNull()
    expect(host.querySelector('[role="tabpanel"]')?.textContent).toBe('Waiting.')
    await userEvent.click(host.querySelector('[role="tab"][data-value="solved"]') as HTMLElement)
    await vi.waitFor(() =>
      expect(host.querySelector('[role="tabpanel"]:not([hidden])')?.textContent).toBe('Closed.'),
    )
  })

  it('reads the attributes the server kept beside it as props, unless the page set one since', async () => {
    const { host } = await mount({
      name: 'held',
      html:
        prerendered('poly-input', ' data-poly-held-aria-label="Search"', '', '<input>') +
        prerendered(
          'poly-input',
          ' aria-label="Find" data-poly-held-aria-label="Search"',
          '',
          '<input>',
        ),
    })
    const inputs = [...host.querySelectorAll('input')]
    expect(inputs.map((input) => input.getAttribute('aria-label'))).toEqual(['Search', 'Find'])
  })

  it('leaves an element inside a server’s rendering to the element around it', async () => {
    // An element the server rendered inside another carries the mark and no children of its own.
    const html =
      '<div><poly-badge hidden data-poly-prerendered><span data-server>Old</span></poly-badge></div>'
    const seen = await renders(async () => {
      const { host } = await mount({ name: 'inside', html })
      expect(host.querySelector('[data-server]')?.textContent).toBe('Old')
    })
    expect(seen).toEqual([])
  })

  it('works once it renders, as an element the page wrote does', async () => {
    const pressed = vi.fn()
    const { host } = await mount({
      name: 'controls',
      html:
        prerendered('poly-input', ' placeholder="Name"', '', '<input placeholder="Name">') +
        prerendered('poly-button', ' label="Save"', '', '<button>Save</button>'),
    })
    host.querySelector('poly-button')?.addEventListener('poly-click', pressed)
    const input = host.querySelector('input') as HTMLInputElement
    await userEvent.type(input, 'Ada')
    expect(input.value).toBe('Ada')
    await userEvent.click(host.querySelector('button') as HTMLButtonElement)
    expect(pressed).toHaveBeenCalledTimes(1)
  })

  it('puts the server’s markup back when it is restored, and renders from it again', async () => {
    const html = prerendered(
      'poly-card',
      ' data-poly-held-title="Plan"',
      '<poly-badge>One</poly-badge>',
      '<div data-server>One</div>',
    )
    const { host } = await mount({ name: 'restored', html })
    expect(host.querySelector('[data-member="card"]')?.textContent).toContain('Plan')
    restore(host)
    expect(host.innerHTML).toBe(parsed(html))

    const card = host.querySelector('poly-card') as HTMLElement
    card.remove()
    host.append(card)
    await vi.waitFor(() => expect(card.querySelector('[data-server]')).toBeNull())
    expect(card.querySelector('[data-member="badge"]')?.textContent).toBe('One')
  })

  it('gives its member what a reader typed in the server’s rendering, with the focus and the selection', async () => {
    const changes: unknown[] = []
    // The selection as the engine keeps it: one engine reports no direction where another does.
    let kept: unknown[] = []
    const { host } = await mount({
      name: 'typed',
      html:
        prerendered(
          'poly-input',
          ' name="name" aria-label="Name"',
          '',
          '<input name="name" aria-label="Name" data-server>',
        ) +
        prerendered(
          'poly-input',
          ' name="email" type="email" aria-label="Email"',
          '',
          '<input name="email" type="email" aria-label="Email" data-server>',
        ) +
        prerendered('poly-input', ' name="city" aria-label="City"', '', '<input data-server>'),
      // A reader types into the server's fields, and selects in one, before the script runs.
      setup: (find) => {
        find('poly-input', 0).addEventListener('poly-change', (event) =>
          changes.push((event as CustomEvent<unknown>).detail),
        )
        const name = find('input', 0) as unknown as HTMLInputElement
        name.value = 'Ada Lovelace'
        ;(find('input', 1) as unknown as HTMLInputElement).value = 'ada@example.org'
        name.focus()
        name.setSelectionRange(2, 5, 'backward')
        kept = [name.selectionStart, name.selectionEnd, name.selectionDirection]
      },
    })
    expect(host.querySelector('[data-server]')).toBeNull()
    const [name, email, city] = [...host.querySelectorAll('input')] as HTMLInputElement[]
    expect([name?.value, email?.value, city?.value]).toEqual([
      'Ada Lovelace',
      'ada@example.org',
      '',
    ])
    expect(document.activeElement).toBe(name)
    expect(kept.slice(0, 2)).toEqual([2, 5])
    expect([name?.selectionStart, name?.selectionEnd, name?.selectionDirection]).toEqual(kept)
    // The member took the text as a person's typing, so the element reports it.
    expect(changes).toEqual(['Ada Lovelace'])
    expect(host.querySelector('poly-input')?.value).toBe('Ada Lovelace')
  })

  it('keeps what a reader typed over the value the page holds, which follows it', async () => {
    const { host } = await mount({
      name: 'controlled',
      html: prerendered(
        'poly-input',
        ' value="Ada" aria-label="Name"',
        '',
        '<input value="Ada" aria-label="Name" data-server>',
      ),
      setup: (find) => {
        ;(find('input', 0) as unknown as HTMLInputElement).value = 'Ada Lovelace'
      },
    })
    const element = host.querySelector('poly-input')
    const input = host.querySelector('input') as HTMLInputElement
    expect(input.hasAttribute('data-server')).toBe(false)
    await new Promise((done) => requestAnimationFrame(done))
    expect(input.value).toBe('Ada Lovelace')
    expect(element?.value).toBe('Ada Lovelace')
  })

  it('renders from what the page wrote when a morph gives it the server’s rendering again', async () => {
    const { host } = await mount({
      name: 'morphed',
      html: prerendered(
        'poly-card',
        '',
        '<poly-badge>One</poly-badge>',
        '<div data-server>One</div>',
      ),
    })
    const card = host.querySelector('poly-card') as HTMLElement
    expect(card.querySelector('[data-server]')).toBeNull()
    // A morph (Turbo's, idiomorph's) makes the element's children the server's rendering again.
    const server = document.createElement('div')
    server.setAttribute('data-server', '')
    server.textContent = 'One'
    card.replaceChildren(document.createComment('poly-rendering'), server)
    await vi.waitFor(() => expect(card.querySelector('[data-server]')).toBeNull())
    expect(card.querySelectorAll('[data-member="card"]')).toHaveLength(1)
    expect(card.querySelector('[data-member="badge"]')?.textContent).toBe('One')
  })

  it('renders from the children the page puts in it in place of the ones it wrote', async () => {
    const { host } = await mount({
      name: 'replaced',
      html: prerendered(
        'poly-card',
        '',
        '<poly-badge>One</poly-badge>',
        '<div data-server>One</div>',
      ),
    })
    const card = host.querySelector('poly-card') as HTMLElement
    card.innerHTML = '<poly-badge>Two</poly-badge>'
    await vi.waitFor(() =>
      expect(card.querySelector('[data-member="badge"]')?.textContent).toBe('Two'),
    )
    expect(card.textContent).not.toContain('One')
  })
})
