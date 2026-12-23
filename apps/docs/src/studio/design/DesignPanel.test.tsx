import { accessibilityFaults } from '@polymorph/engine/testing'
import {
  applyAll,
  tokenTable,
  type Operation,
  type Pairing,
  type Project,
} from '@polymorph/project'
import { proposeTheme } from '@polymorph/project/propose'
import { DATA_ATTRS, setMode, TYPE_BASE_PX } from '@polymorph/theme'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import { smallProject } from '../storage/project.fixture'
import { STUDIO_PAIRING } from '../StudioPage'
import { COLOURED_STRENGTH } from './accent'
import { DesignPanel } from './DesignPanel'
import type { Dispatch, DispatchOptions } from './edit'
import type { Proposer } from './looks'
import { readPx } from './tokens'

/**
 * The design panel in a real browser, wired to a small store over the core's `applyAll`, as the
 * page wires it to the project store: what each group of controls draws, the operations each edit
 * dispatches, a refused change and its reason beside its control, a fault the pairing has beside
 * the setting that causes it, the token table, the systems, the mood words, and accessibility.
 */

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await page.viewport(1200, 900)
  installThemes()
  setMode('light')
})

afterEach(() => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
})

interface Sent {
  ops: Operation[]
  options: DispatchOptions
}

/** A store of one project: each dispatch is applied with `applyAll` and recorded. */
function Store({ initial, sent, engine }: { initial: Project; sent: Sent[]; engine?: Proposer }) {
  const [project, setProject] = useState(initial)
  const [pairing, setPairing] = useState<Pairing>({ system: 'plain', palette: 'neutral' })
  const latest = useRef(initial)
  const dispatch: Dispatch = (ops, options) => {
    sent.push({ ops: [...ops], options })
    const result = applyAll(latest.current, ops, { registry: REGISTRY })
    if (!result.ok) return { ok: false, faults: result.faults }
    latest.current = result.project
    setProject(result.project)
    return { ok: true }
  }
  return (
    <DesignPanel
      project={project}
      pairing={pairing}
      dispatch={dispatch}
      onPairingChange={setPairing}
      {...(engine === undefined ? {} : { engine })}
    />
  )
}

/** Draws the panel in Studio's pairing, as the overlay draws it. */
function draw(
  initial: Project = smallProject(),
  engine?: Proposer,
): { sent: Sent[]; panel: HTMLElement } {
  const sent: Sent[] = []
  host = document.createElement('main')
  host.setAttribute(DATA_ATTRS.system, STUDIO_PAIRING.system)
  host.setAttribute(DATA_ATTRS.palette, STUDIO_PAIRING.palette)
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(
      <Store initial={initial} sent={sent} {...(engine === undefined ? {} : { engine })} />,
    )
  })
  return { sent, panel: host }
}

const last = (sent: Sent[]) => sent.at(-1)

/** A brand colour a person types, as its code. */
const hex = (digits: string) => `#${digits}`

/** A token's value in light mode for the project's main pairing. */
function light(project: Project, name: string): string {
  const table = tokenTable(project, { system: 'plain', palette: 'neutral' }, REGISTRY)
  if (!table.ok) throw new Error('the pairing does not resolve')
  return table.table.light.find((row) => row.name === name)!.value
}

async function choose(field: string, option: string) {
  await userEvent.click(page.getByRole('combobox', { name: field }))
  await userEvent.click(page.getByRole('option', { name: option, exact: false }).first())
}

/** The text of the field's description or error: what is drawn under a control. */
function under(control: Element): string {
  const ids = (control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
  return ids.map((id) => document.getElementById(id)?.textContent ?? '').join(' ')
}

const SKIP = ['region', 'page-has-heading-one']

/** What `find` finds, once it finds it: it throws until then, so `vi.waitFor` tries again. */
function found<T>(find: () => T | null | undefined, what: string): T {
  const thing = find()
  if (thing === null || thing === undefined) throw new Error(`There is no ${what} yet.`)
  return thing
}

/** The small project with its palette's colour strength raised from None. */
function coloured(): Project {
  const project = smallProject()
  return {
    ...project,
    palettes: { neutral: { ...project.palettes.neutral!, chromaBudget: 'medium' } },
  }
}

/** The small project with a second system, which nothing wears. */
function twoSystems(): Project {
  const project = smallProject()
  return {
    ...project,
    systems: { ...project.systems, other: { ...project.systems.plain!, name: 'other' } },
  }
}

describe('the simple controls', () => {
  it('draws one labelled control for each first decision', () => {
    draw()
    for (const name of ['Hue', 'Tint in the greys', 'Text size']) {
      expect(page.getByRole('slider', { name }).elements()).toHaveLength(1)
    }
    for (const name of [
      'Corners',
      'Type style',
      'Body font',
      'Display font',
      'Code font',
      'Depth',
      'Motion',
    ]) {
      expect(page.getByRole('combobox', { name }).elements()).toHaveLength(1)
    }
    for (const name of ['Spacing', 'Contrast', 'Light or dark at first']) {
      expect(page.getByRole('radiogroup', { name }).elements()).toHaveLength(1)
    }
    // No sentence sends the designer elsewhere to make the first control work.
    expect(host!.textContent).not.toContain('More controls, so')
  })

  it('dispatches the axis a choice sets, labelled in the designer’s words', async () => {
    const { sent } = draw()
    await choose('Corners', 'Round')
    expect(last(sent)).toEqual({
      ops: [{ type: 'system.set', name: 'plain', path: ['axes', 'geometry'], value: 'round' }],
      options: { label: 'Corners: Round' },
    })
    await userEvent.click(page.getByRole('radio', { name: 'Roomy' }))
    expect(last(sent)?.ops).toEqual([
      { type: 'system.set', name: 'plain', path: ['axes', 'density'], value: 'comfortable' },
    ])
    await userEvent.click(page.getByRole('radio', { name: 'Dark' }))
    expect(last(sent)?.ops).toEqual([
      { type: 'system.set', name: 'plain', path: ['defaultMode'], value: 'dark' },
    ])
    expect(page.getByRole('radio', { name: 'Dark' }).element().getAttribute('aria-checked')).toBe(
      'true',
    )
  })

  it('dispatches a slider’s steps under one tag, so a drag is one step of the history', async () => {
    const { sent } = draw(coloured())
    const accent = page.getByRole('slider', { name: 'Hue' }).element() as HTMLElement
    const hue = Number(accent.getAttribute('aria-valuenow'))
    accent.focus()
    await userEvent.keyboard('{ArrowRight}')
    await userEvent.keyboard('{ArrowRight}')
    expect(sent.map(({ ops }) => ops)).toEqual([
      [{ type: 'palette.set', name: 'neutral', path: ['accentHue'], value: hue + 1 }],
      [{ type: 'palette.set', name: 'neutral', path: ['accentHue'], value: hue + 2 }],
    ])
    expect(sent.map(({ options }) => options.tag)).toEqual(['design:accent', 'design:accent'])
    expect(accent.getAttribute('aria-valuetext')).toMatch(/, \d+°$/)
  })

  it('raises a colour strength of None with the accent’s hue, in the same step, and says both', async () => {
    const { sent } = draw()
    const accent = page.getByRole('slider', { name: 'Hue' }).element() as HTMLElement
    const hue = Number(accent.getAttribute('aria-valuenow'))
    expect(under(accent)).toBe('Or move along the rainbow until it feels right.')
    accent.focus()
    await userEvent.keyboard('{ArrowRight}')
    await userEvent.keyboard('{ArrowRight}')
    const raise = (value: number): Operation[] => [
      { type: 'palette.set', name: 'neutral', path: ['accentHue'], value },
      { type: 'palette.set', name: 'neutral', path: ['chromaBudget'], value: COLOURED_STRENGTH },
    ]
    // Each step of the move raises it, so the history's merged step, which keeps the latest
    // operations under the latest label, raises it too.
    expect(sent.map(({ ops }) => ops)).toEqual([raise(hue + 1), raise(hue + 2)])
    for (const { options } of sent) {
      expect(options).toEqual({
        label: expect.stringMatching(/^Accent colour: .+, and colour strength: Medium$/),
        tag: 'design:accent',
      })
    }
    // A later move, once the strength is the designer's, sets the hue alone.
    await userEvent.click(page.getByRole('radio', { name: 'Roomy' }))
    accent.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(last(sent)?.ops).toEqual([
      { type: 'palette.set', name: 'neutral', path: ['accentHue'], value: hue + 3 },
    ])
  })

  it('keeps a brand colour exactly where its words stay readable, until the hue is moved', async () => {
    const { sent } = draw()
    const field = page.getByRole('textbox', { name: 'Brand colour' })
    await userEvent.fill(field, '0a7c66')
    await userEvent.keyboard('{Enter}')
    const fill = { 'accent.bg': hex('0a7c66') }
    await vi.waitFor(() =>
      expect(last(sent)).toMatchObject({
        ops: expect.arrayContaining([
          expect.objectContaining({
            path: ['pins'],
            value: { light: expect.objectContaining(fill), dark: expect.objectContaining(fill) },
          }),
        ]),
        options: { label: `Brand colour: ${hex('0a7c66')}` },
      }),
    )
    const input = field.element() as HTMLInputElement
    expect(under(input)).toContain('Your main buttons use this exact colour.')

    // The slider takes the exact colour off, or moving it would change nothing.
    const hue = page.getByRole('slider', { name: 'Hue' }).element() as HTMLElement
    hue.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(last(sent)?.ops).toContainEqual({
      type: 'palette.set',
      name: 'neutral',
      path: ['pins'],
    })
    await vi.waitFor(() => expect(input.value.toLowerCase()).not.toContain('0a7c66'))
  })

  it('says why it takes the nearest shade of a brand colour, and why it refuses a grey', async () => {
    const { sent } = draw(coloured())
    const field = page.getByRole('textbox', { name: 'Brand colour' })
    await userEvent.fill(field, 'ff5a5f')
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() =>
      expect(last(sent)?.ops[0]).toMatchObject({ type: 'palette.set', path: ['accentHue'] }),
    )
    const input = field.element() as HTMLInputElement
    expect(input.value.toLowerCase()).toContain('ff5a5f')
    expect(under(input)).toContain('its nearest readable shade')

    const count = sent.length
    await userEvent.fill(field, '808080')
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(under(input)).toMatch(/words on this grey/))
    expect(sent).toHaveLength(count)
  })

  it('sets the text size as the type base, and a font with its fallback class', async () => {
    const { sent } = draw()
    const size = page.getByRole('slider', { name: 'Text size' }).element() as HTMLElement
    size.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(last(sent)?.ops).toEqual([
      { type: 'system.set', name: 'plain', path: ['overrides', 'type', 'base'], value: 16.5 },
    ])
    await choose('Body font', 'Inter')
    expect(last(sent)?.ops).toEqual([
      {
        type: 'system.set',
        name: 'plain',
        path: ['fonts', 'body'],
        value: { family: 'Inter Variable', fallback: 'sans' },
      },
    ])
  })

  it('refuses a change the checker refuses, says why under its control, and dispatches nothing', async () => {
    // Small text set as large as the body, so a smaller body would put it above the body.
    const project = smallProject()
    const plain = project.systems.plain!
    const set = {
      ...project,
      systems: { plain: { ...plain, overrides: { type: { sm: TYPE_BASE_PX } } } },
    }
    const { sent } = draw(set)
    const size = page.getByRole('slider', { name: 'Text size' }).element() as HTMLElement
    size.focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(sent).toEqual([])
    await vi.waitFor(() => expect(under(size)).toMatch(/^Not applied: .*monotone under the base/))
    expect(Number(size.getAttribute('aria-valuenow'))).toBe(TYPE_BASE_PX)
  })
})

describe('a fault the pairing has', () => {
  // Secondary text pinned to the quiet background's colour, which cannot be read on the page.
  const faulty = () => {
    const project = smallProject()
    return {
      ...project,
      palettes: {
        neutral: {
          ...project.palettes.neutral!,
          pins: { light: { 'text.secondary': light(project, '--pm-bg-subtle') } },
        },
      },
    }
  }

  it('is counted at the top, listed there, and shown beside the pin that causes it', async () => {
    draw(faulty())
    const count = page.getByRole('button', { name: /^\d+ to fix$/ })
    await userEvent.click(count)
    const list = await vi.waitFor(() =>
      found(() => document.querySelector('[role="dialog"][aria-label="Readability"]'), 'list'),
    )
    expect(list.textContent).toMatch(/\d+ things? to fix/)
    expect(list.querySelectorAll('li').length).toBeGreaterThan(0)
    expect(list.textContent).toMatch(/Hard to read in light mode: /)
    expect(list.textContent).toMatch(/under More controls\.$/)
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(document.querySelector('[aria-label="Readability"]')).toBeNull())
    const more = page.getByRole('button', { name: /^More controls \(\d+ to fix\)$/ })
    await userEvent.click(more)
    await userEvent.click(page.getByRole('button', { name: /^Colour \(\d+ to fix\)$/ }))
    const pin = page
      .getByRole('button', { name: /secondary text, light/i })
      .first()
      .element()
    const field = pin.closest('[data-member="form-field"]') ?? pin.parentElement!
    await vi.waitFor(() => expect(field.textContent).toMatch(/Hard to read in light mode: /))
    // One pinned colour fails on several backgrounds: the first is in full, the rest counted.
    expect(field.textContent).toMatch(/And \d+ more like it\./)
  })
})

describe('more controls', () => {
  it('groups every setting by what it changes, and sets an override with its engine name shown', async () => {
    const { sent } = draw()
    await userEvent.click(page.getByRole('button', { name: 'More controls' }))
    for (const category of [
      'Colour',
      'Corners',
      'Spacing',
      'Depth',
      'Type',
      'Focus',
      'Details',
      'Component exceptions',
      'About this system',
    ]) {
      expect(page.getByRole('button', { name: category, exact: true }).elements()).toHaveLength(1)
    }
    await userEvent.click(page.getByRole('button', { name: 'Corners', exact: true }))
    const medium = page.getByRole('slider', { name: 'Medium corners' }).element() as HTMLElement
    expect(under(medium)).toMatch(/overrides\.radius\.md/)
    medium.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(last(sent)?.ops).toEqual([
      { type: 'system.set', name: 'plain', path: ['overrides', 'radius', 'md'], value: 9 },
    ])
    await vi.waitFor(() =>
      expect(page.getByRole('button', { name: 'Reset medium corners' }).elements()).toHaveLength(1),
    )
    await userEvent.click(page.getByRole('button', { name: 'Reset medium corners' }))
    expect(last(sent)?.ops).toEqual([{ type: 'system.set', name: 'plain', path: ['overrides'] }])
  })

  it('adds a component exception with its reason, and removes it', async () => {
    const { sent } = draw()
    await userEvent.click(page.getByRole('button', { name: 'More controls' }))
    await userEvent.click(page.getByRole('button', { name: 'Component exceptions' }))
    await choose('Component', 'Button')
    await choose('Decision', 'Corners of buttons and fields')
    await choose('Its own step', 'Fully round')
    await userEvent.fill(page.getByRole('textbox', { name: 'Why' }), 'Our buttons are pills.')
    await userEvent.click(page.getByRole('button', { name: 'Add the exception' }))
    expect(last(sent)?.ops).toEqual([
      {
        type: 'system.set',
        name: 'plain',
        path: ['overrides', 'exceptions'],
        value: [
          {
            component: 'button',
            family: 'radius',
            class: 'control',
            step: 'pill',
            because: 'Our buttons are pills.',
          },
        ],
      },
    ])
    await userEvent.click(page.getByRole('button', { name: /^Remove the exception for Button/ }))
    expect(last(sent)?.ops).toEqual([{ type: 'system.set', name: 'plain', path: ['overrides'] }])
  })
})

describe('the token table', () => {
  it('turns an edited value into its override, and refuses one that is hard to read', async () => {
    const { sent } = draw()
    await userEvent.click(page.getByRole('tab', { name: 'Tokens' }))
    await userEvent.fill(page.getByRole('searchbox', { name: 'Search the tokens' }), 'radius-md')
    await userEvent.click(page.getByRole('button', { name: /^Edit Value of --pm-radius-md/ }))
    const corner = readPx(light(smallProject(), '--pm-radius-md'))! + 2
    const wanted = `${String(corner)}px`
    await userEvent.fill(page.getByRole('textbox', { name: 'Value of --pm-radius-md' }), wanted)
    await userEvent.keyboard('{Enter}')
    expect(last(sent)?.ops).toEqual([
      { type: 'system.set', name: 'plain', path: ['overrides', 'radius', 'md'], value: corner },
    ])
    await vi.waitFor(() => expect(host!.textContent).toContain(wanted))

    await userEvent.fill(
      page.getByRole('searchbox', { name: 'Search the tokens' }),
      'text-secondary',
    )
    await userEvent.click(page.getByRole('button', { name: /^Edit Value of --pm-text-secondary/ }))
    await userEvent.fill(
      page.getByRole('textbox', { name: 'Value of --pm-text-secondary' }),
      light(smallProject(), '--pm-bg-subtle'),
    )
    await userEvent.keyboard('{Enter}')
    expect(sent).toHaveLength(1)
    const field = page.getByRole('textbox', { name: 'Value of --pm-text-secondary' }).element()
    await vi.waitFor(() => expect(under(field)).toMatch(/^Hard to read in light mode: /))
  })

  it('says what a token follows when no override sets it', async () => {
    draw()
    await userEvent.click(page.getByRole('tab', { name: 'Tokens' }))
    await userEvent.fill(page.getByRole('searchbox', { name: 'Search the tokens' }), 'bg-scrim')
    await vi.waitFor(() =>
      expect(host!.textContent).toMatch(/Follows the palette and Contrast\. No override sets it\./),
    )
  })

  it('lists the families in words with the custom properties each holds, and opens one in place', async () => {
    draw()
    await userEvent.click(page.getByRole('tab', { name: 'Tokens' }))
    const families = page.getByRole('list', { name: 'Token families' }).element()
    const items = [...families.querySelectorAll('li')]
    const background = items.find(
      (item) => item.querySelector('button')?.textContent === 'Background',
    )
    expect(background?.textContent).toContain('--pm-bg-*')
    expect(items.some((item) => item.querySelector('button')?.textContent === 'Corners')).toBe(true)
    // No family is named by its key alone.
    expect(items.map((item) => item.querySelector('button')?.textContent)).not.toContain('bg')

    await userEvent.click(page.getByRole('button', { name: 'Corners', exact: true }))
    expect(page.getByRole('heading', { name: 'Corners' }).elements()).toHaveLength(1)
    expect(
      page.getByRole('table', { name: /^The corners tokens in light mode/ }).elements(),
    ).toHaveLength(1)
    await vi.waitFor(() => expect(document.activeElement?.textContent).toBe('All token families'))
    await userEvent.click(page.getByRole('button', { name: 'All token families' }))
    await vi.waitFor(() => expect(document.activeElement?.textContent).toBe('Corners'))
  })

  it('finds a family by its words or by its key', async () => {
    draw()
    await userEvent.click(page.getByRole('tab', { name: 'Tokens' }))
    const search = page.getByRole('searchbox', { name: 'Search the tokens' })
    await userEvent.fill(search, 'corners')
    await vi.waitFor(() =>
      expect(
        page
          .getByRole('heading', { level: 3 })
          .elements()
          .map((heading) => heading.textContent),
      ).toEqual(['Corners']),
    )
    expect(host!.textContent).toContain('--pm-radius-md')
    await userEvent.fill(search, 'radius')
    await vi.waitFor(() =>
      expect(
        page
          .getByRole('heading', { level: 3 })
          .elements()
          .map((heading) => heading.textContent),
      ).toContain('Corners'),
    )
  })
})

describe('the top of the panel', () => {
  it('puts the system and its menu first, the word on readability beside them, then the tabs', async () => {
    draw()
    const system = page.getByRole('combobox', { name: 'System' }).element()
    const actions = page.getByRole('button', { name: 'Actions for the system plain' }).element()
    const readable = page.getByRole('button', { name: 'Readable' }).element()
    const tabs = page.getByRole('tablist').element()
    const order = [system, actions, readable, tabs]
    for (const [index, element] of order.entries()) {
      const next = order[index + 1]
      if (next === undefined) continue
      expect(element.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
    // The system, its menu and the word sit on one row, and the tabs follow it.
    const middle = (element: Element) => {
      const box = element.getBoundingClientRect()
      return box.top + box.height / 2
    }
    expect(Math.abs(middle(actions) - middle(system))).toBeLessThan(4)
    expect(Math.abs(middle(readable) - middle(system))).toBeLessThan(4)
    expect(tabs.getBoundingClientRect().top).toBeGreaterThan(system.getBoundingClientRect().bottom)
    expect(host!.textContent).not.toMatch(/Everything is readable/)

    await userEvent.click(readable)
    await vi.waitFor(() =>
      expect(document.querySelector('[aria-label="Readability"]')?.textContent).toMatch(
        /^Everything is readable: \d+ pairs of colours pass/,
      ),
    )
  })
})

describe('the systems', () => {
  /** A menu item, by its words, once the system's menu is open. */
  const item = (name: string | RegExp) =>
    vi.waitFor(() =>
      found(
        () =>
          [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((candidate) =>
            typeof name === 'string'
              ? candidate.textContent === name
              : name.test(candidate.textContent ?? ''),
          ),
        `menu item ${String(name)}`,
      ),
    )
  const menu = (system: string) =>
    userEvent.click(page.getByRole('button', { name: `Actions for the system ${system}` }))

  it('says how many screens wear each, duplicates one, renames the copy and deletes it', async () => {
    const { sent } = draw()
    const system = page.getByRole('combobox', { name: 'System' }).element()
    await userEvent.click(system)
    const option = await vi.waitFor(() =>
      found(() => document.querySelector('[role="option"]'), 'option'),
    )
    expect(option.textContent).toContain('1 screen wears it. It is the project’s main system')
    await userEvent.keyboard('{Escape}')

    // Delete is off, and its words say why.
    await menu('Plain')
    const off = await item(/^Delete/)
    expect(off.textContent).toBe('Delete (the only system)')
    expect(off.getAttribute('aria-disabled') ?? off.getAttribute('data-disabled')).not.toBeNull()

    await userEvent.click(await item('Duplicate'))
    expect(last(sent)?.ops[0]).toMatchObject({ type: 'system.add', system: { name: 'plain-copy' } })
    await vi.waitFor(() => expect(system.textContent).toMatch(/Plain copy/))
    await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).toBeNull())

    await menu('Plain copy')
    await userEvent.click(await item('Rename'))
    const name = page.getByRole('textbox', { name: 'Name' })
    await vi.waitFor(() => expect((name.element() as HTMLInputElement).value).toBe('plain-copy'))
    await userEvent.fill(name, 'My Brand')
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Saved as “my-brand”')
    await userEvent.keyboard('{Enter}')
    expect(last(sent)?.ops).toEqual([{ type: 'system.rename', from: 'plain-copy', to: 'my-brand' }])
    await vi.waitFor(() => expect(system.textContent).toMatch(/My brand/))
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())

    await menu('My brand')
    await userEvent.click(await item('Delete'))
    await userEvent.click(page.getByRole('button', { name: 'Delete' }).last())
    await vi.waitFor(() =>
      expect(last(sent)?.ops).toEqual([{ type: 'system.remove', name: 'my-brand' }]),
    )
    await vi.waitFor(() => expect(system.textContent).toMatch(/Plain/))
  })

  it('says in the menu that a system a screen wears is kept', async () => {
    draw(twoSystems())
    await menu('Plain')
    expect((await item(/^Delete/)).textContent).toBe('Delete (in use)')
  })
})

describe('the mood words', () => {
  const engine: Proposer = {
    propose: (words, pins, basedOn) =>
      Promise.resolve(
        proposeTheme(REGISTRY.theme, {
          intent: words,
          ...(pins === undefined ? {} : { pins }),
          ...(basedOn === undefined ? {} : { basedOn }),
        }),
      ),
  }

  it('shows three looks with the words used and not understood, and uses one as one step', async () => {
    const { sent } = draw(smallProject(), engine)
    await userEvent.click(page.getByRole('tab', { name: 'Mood words' }))
    await userEvent.fill(
      page.getByRole('textbox', { name: 'Describe the look' }),
      'calm, editorial, zzyzx',
    )
    await userEvent.click(page.getByRole('button', { name: 'Show three looks' }))
    await vi.waitFor(() =>
      expect(
        page.getByRole('button', { name: /^Use this look, look \d$/ }).elements(),
      ).toHaveLength(3),
    )
    const text = host!.textContent ?? ''
    expect(text).toMatch(/Words used:\s*calm\s*editorial/)
    expect(text).toMatch(/Words not understood:\s*zzyzx/)
    expect(text).toMatch(/Starts from /)

    await userEvent.click(page.getByRole('button', { name: 'Use this look, look 2' }))
    expect(sent).toHaveLength(1)
    expect(sent[0]?.options.label).toBe('Used a look: calm, editorial, zzyzx')
    expect(sent[0]?.ops.map((op) => [op.type, (op as { path: unknown }).path])).toEqual([
      ['system.set', []],
      ['palette.set', []],
    ])
    await vi.waitFor(() => expect(host!.textContent).toMatch(/In use/))

    expect(await accessibilityFaults(host!, { skip: SKIP })).toEqual([])
  }, 60_000)

  it('keeps the colours the palette pins unless the designer lets them go', async () => {
    const asked: unknown[] = []
    const recording: Proposer = {
      propose: (words, pins, basedOn) => {
        asked.push(pins)
        return engine.propose(words, pins, basedOn)
      },
    }
    const project = smallProject()
    const accent = light(project, '--pm-accent-bg')
    const pinned = {
      ...project,
      palettes: {
        neutral: { ...project.palettes.neutral!, pins: { light: { 'accent.bg': accent } } },
      },
    }
    draw(pinned, recording)
    await userEvent.click(page.getByRole('tab', { name: 'Mood words' }))
    await userEvent.fill(page.getByRole('textbox', { name: 'Describe the look' }), 'calm')
    const keep = page.getByRole('switch', { name: 'Keep the colours you pinned' })
    expect(keep.element().getAttribute('aria-checked')).toBe('true')
    await userEvent.click(page.getByRole('button', { name: 'Show three looks' }))
    await vi.waitFor(() => expect(asked).toHaveLength(3))
    expect(asked.every((pins) => JSON.stringify(pins).includes(accent))).toBe(true)

    await userEvent.click(keep)
    await userEvent.click(page.getByRole('button', { name: 'Show three looks' }))
    await vi.waitFor(() => expect(asked).toHaveLength(6))
    expect(asked.slice(3)).toEqual([undefined, undefined, undefined])
  }, 60_000)
})

describe('accessibility', () => {
  it('has no fault in the simple controls, with More controls open, or in the token families', async () => {
    draw()
    expect(await accessibilityFaults(host!, { skip: SKIP })).toEqual([])
    await userEvent.click(page.getByRole('button', { name: 'More controls' }))
    for (const category of ['Colour', 'Corners', 'Spacing', 'Depth', 'Type', 'Focus', 'Details']) {
      await userEvent.click(page.getByRole('button', { name: category, exact: true }))
    }
    await userEvent.click(page.getByRole('button', { name: 'Component exceptions' }))
    await userEvent.click(page.getByRole('button', { name: 'About this system' }))
    expect(await accessibilityFaults(host!, { skip: SKIP })).toEqual([])
    await userEvent.click(page.getByRole('tab', { name: 'Tokens' }))
    expect(await accessibilityFaults(host!, { skip: SKIP })).toEqual([])
    await userEvent.click(page.getByRole('button', { name: 'Corners', exact: true }))
    expect(await accessibilityFaults(host!, { skip: SKIP })).toEqual([])
  }, 60_000)
})
