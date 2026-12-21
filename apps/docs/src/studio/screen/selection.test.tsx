import type { ScreenElement } from '@polymorph/project'
import { accessibilityFaults } from '@polymorph/engine/testing'
import { toast } from '@polymorph/react-ui'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page as browser, userEvent } from 'vitest/browser'

import { installThemes } from '../../themes'
import type { Session } from '../state/session'
import { cleanUp, testSession } from '../state/session.fixture'
import { loadStarter } from '../state/starter'
import { StudioPage } from '../StudioPage'
import { placesById } from './layers'

/**
 * Selecting on a screen, in a real browser, on the starter's Sign in screen: pressing on the
 * stage, the layers' keys, an edit in the inspector, text edited where the screen draws it, the
 * selection through undo and redo, the screen's name in words, and the page's accessibility with
 * something selected.
 */

const SIGN_IN = 'scr_signin00'
const EMAIL_FIELD = 'n_mq60tj44'
const EMAIL_INPUT = 'n_946cdh3i'
const PASSWORD_FIELD = 'n_qnzqz4z8'
const OTP_FIELD = 'n_3cr06qva'
const ACTIONS = 'n_ms928xvo'
const SIGN_IN_BUTTON = 'n_umck6cv2'
/** The Inbox screen's list page, outside its placed block. */
const INBOX_LIST = 'n_jbp9cw6j'

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await browser.viewport(1440, 900)
  installThemes()
})

afterEach(async () => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
  toast.dismiss()
  await cleanUp()
})

/** The page over a new project made from the starter, on its Sign in screen. */
async function open(screen = SIGN_IN): Promise<{ page: HTMLElement; session: Session }> {
  const { session } = testSession({ loadStarter })
  expect(await session.newProject({ kind: 'starter', name: 'Northbeam' })).toBe(true)
  session.view.set({ area: 'screens', screen })
  host = document.createElement('main')
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(<StudioPage session={session} />)
  })
  return { page: host, session }
}

/** What `find` finds, once it finds it. */
function found<T>(find: () => T | null | undefined, what: string): T {
  const thing = find()
  if (thing === null || thing === undefined) throw new Error(`There is no ${what} yet.`)
  return thing
}

const row = (id: string) =>
  vi.waitFor(() =>
    found(() => document.querySelector<HTMLElement>(`[data-layer="${id}"]`), `layer ${id}`),
  )

const mark = (id: string) =>
  vi.waitFor(() =>
    found(() => document.querySelector<HTMLElement>(`[data-mark="${id}"]`), `mark of ${id}`),
  )

/** The layer the stage's marks are drawn in, which takes presses. */
const marks = () =>
  vi.waitFor(() =>
    found(
      () => document.querySelector<HTMLElement>('[data-mark-layer]'),
      'the layer of marks over the screen',
    ),
  )

const selection = (session: Session) => session.view.getSnapshot().selection
const project = (session: Session) => session.store.getSnapshot().project!
const labels = (session: Session) =>
  session.store.getSnapshot().history.past.map((entry) => entry.label)

/** An element of the Sign in screen as the project holds it now. */
const element = (session: Session, id: string) =>
  placesById(project(session).screens[SIGN_IN]!).get(id)?.node as ScreenElement | undefined

/**
 * Where an element's mark is, as a point in the layer of marks: its middle, or a share across. A
 * press is handed a copy, because the browser's driver scales the point it is given in place.
 */
async function pointOf(id: string, across = 0.5, down = 0.5) {
  const box = (await mark(id)).getBoundingClientRect()
  const layer = (await marks()).getBoundingClientRect()
  return {
    x: box.left - layer.left + box.width * across,
    y: box.top - layer.top + box.height * down,
  }
}

describe('selecting on a screen', () => {
  it('selects the deepest element under a press on the stage, and another with Shift', async () => {
    const { session } = await open()
    // Learn where the button and the email field are drawn by selecting them in the layers.
    await userEvent.click(await row(SIGN_IN_BUTTON))
    expect((await mark(SIGN_IN_BUTTON)).textContent).toBe('Button')
    const button = await pointOf(SIGN_IN_BUTTON)
    await userEvent.click(await row(EMAIL_FIELD))
    // The field's lowest quarter is its input.
    const input = await pointOf(EMAIL_FIELD, 0.5, 0.85)

    await userEvent.click(await marks(), { position: { ...button } })
    await vi.waitFor(() => expect(selection(session)).toEqual([SIGN_IN_BUTTON]))
    await userEvent.click(await marks(), { position: { ...input }, modifiers: ['Shift'] })
    await vi.waitFor(() => expect(selection(session)).toEqual([SIGN_IN_BUTTON, EMAIL_INPUT]))
    expect((await mark(EMAIL_INPUT)).textContent).toBe('Input')
    // Shift and a press on a selected element takes it out.
    await userEvent.click(await marks(), { position: { ...button }, modifiers: ['Shift'] })
    await vi.waitFor(() => expect(selection(session)).toEqual([EMAIL_INPUT]))
    // The layers show the same selection.
    expect((await row(EMAIL_INPUT)).getAttribute('aria-selected')).toBe('true')
    expect((await row(SIGN_IN_BUTTON)).getAttribute('aria-selected')).toBe('false')
  })

  it('outlines what is under the pointer, on the stage and from the layers', async () => {
    const { session } = await open()
    await userEvent.click(await row(SIGN_IN_BUTTON))
    const button = await pointOf(SIGN_IN_BUTTON)
    await userEvent.click(await row(EMAIL_FIELD))
    await userEvent.hover(await marks(), { position: { ...button } })
    await vi.waitFor(() => expect(session.view.getSnapshot().hover).toBe(SIGN_IN_BUTTON))
    expect(await mark('hover')).toBeTruthy()
    await userEvent.hover(await row(PASSWORD_FIELD))
    await vi.waitFor(() => expect(session.view.getSnapshot().hover).toBe(PASSWORD_FIELD))
  })

  it('removes, duplicates and moves the selection from the layers, each as one step', async () => {
    const { session } = await open()
    await userEvent.click(await row(EMAIL_FIELD))
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}')
    await vi.waitFor(() => expect(labels(session)).toEqual(['Move FormField down']))
    const children = () =>
      (project(session).screens[SIGN_IN]!.root.children ?? []).map(
        (child) => (child as ScreenElement).id,
      )
    expect(children().slice(0, 2)).toEqual([PASSWORD_FIELD, EMAIL_FIELD])
    expect(selection(session)).toEqual([EMAIL_FIELD])

    await userEvent.keyboard('{Control>}d{/Control}')
    await vi.waitFor(() => expect(labels(session).at(-1)).toBe('Duplicate FormField'))
    const copy = selection(session)[0]!
    expect(copy).not.toBe(EMAIL_FIELD)
    expect(element(session, copy)?.component).toBe('FormField')

    await userEvent.keyboard('{Delete}')
    await vi.waitFor(() => expect(labels(session).at(-1)).toBe('Remove FormField'))
    expect(element(session, copy)).toBeUndefined()
    // The next sibling is selected, and focus stays in the layers.
    expect(selection(session)).toEqual([OTP_FIELD])
    await vi.waitFor(() =>
      expect(document.activeElement?.getAttribute('data-layer')).toBe(OTP_FIELD),
    )
  })

  it('ungroups with the keys and from the Place section, and removes from the Place section', async () => {
    const { session } = await open()
    const held = () =>
      (element(session, ACTIONS)?.children ?? []).map((child) => (child as ScreenElement).id)
    const buttons = held()
    await userEvent.click(await row(ACTIONS))
    await userEvent.keyboard('{ControlOrMeta>}{Shift>}g{/Shift}{/ControlOrMeta}')
    await vi.waitFor(() => expect(labels(session)).toEqual(['Ungroup Stack']))
    expect(element(session, ACTIONS)).toBeUndefined()
    expect(selection(session)).toEqual(buttons)

    await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}')
    await vi.waitFor(() => expect(held()).toEqual(buttons))
    await userEvent.click(await row(ACTIONS))
    const inspector = browser.getByRole('region', { name: 'Inspector' })
    await inspector.getByRole('button', { name: 'Ungroup', exact: true }).click()
    await vi.waitFor(() => expect(labels(session)).toEqual(['Ungroup Stack']))
    expect(element(session, ACTIONS)).toBeUndefined()

    await userEvent.click(await row(SIGN_IN_BUTTON))
    await inspector.getByRole('button', { name: 'Remove', exact: true }).click()
    await vi.waitFor(() => expect(labels(session).at(-1)).toBe('Remove Button'))
    expect(element(session, SIGN_IN_BUTTON)).toBeUndefined()
  })

  it('offers no Ungroup for what holds words, and no Remove for the outermost element', async () => {
    await open()
    const inspector = browser.getByRole('region', { name: 'Inspector' })
    await userEvent.click(await row('n_a1w00hfw'))
    await expect.element(inspector.getByRole('button', { name: 'Move', exact: true })).toBeVisible()
    expect(inspector.getByRole('button', { name: 'Ungroup', exact: true }).query()).toBeNull()
    await userEvent.click(await row('n_ppngxbqa'))
    await vi.waitFor(() =>
      expect(inspector.getByRole('button', { name: 'Move', exact: true }).query()).toBeNull(),
    )
    expect(inspector.getByRole('button', { name: 'Remove', exact: true }).query()).toBeNull()
  })

  it('takes first words in the Text field for an element that holds nothing', async () => {
    const { session } = await open()
    const badge = 'n_a1w00hfw'
    await userEvent.click(await row(badge))
    const inspector = browser.getByRole('region', { name: 'Inspector' })
    const field = inspector.getByRole('textbox', { name: 'Text' })
    await userEvent.fill(field, '')
    await vi.waitFor(() => expect(element(session, badge)?.children ?? []).toEqual([]))
    // The field stays, and its first words are the element's text again.
    await userEvent.fill(field, 'Acme')
    await vi.waitFor(() => expect(element(session, badge)?.children).toEqual(['Acme']))
    expect(labels(session).at(-1)).toBe('Badge: text “Acme”')
    await expect.element(field).toHaveFocus()
  })

  it('says why the outermost element cannot be removed, and changes nothing', async () => {
    const { session } = await open()
    await userEvent.click(await row('n_ppngxbqa'))
    await userEvent.keyboard('{Delete}')
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain(
        'The screen’s outermost element can’t be removed.',
      ),
    )
    expect(labels(session)).toEqual([])
  })

  it('selects what holds the selection with Escape', async () => {
    const { session } = await open()
    await userEvent.click(await row(SIGN_IN_BUTTON))
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(selection(session)).toEqual([ACTIONS]))
  })

  it('changes a prop in the inspector as one step, and choosing the default takes it off', async () => {
    const { session } = await open()
    await userEvent.click(await row(SIGN_IN_BUTTON))
    const variant = await vi.waitFor(() => {
      const trigger = browser.getByRole('combobox', { name: 'Variant' }).element()
      // The default is read from the member's spec, which loads on first use.
      expect(trigger.textContent).toContain('Default (Solid)')
      return trigger
    })
    await userEvent.click(variant)
    await userEvent.click(browser.getByRole('option', { name: 'Soft' }))
    await vi.waitFor(() =>
      expect(element(session, SIGN_IN_BUTTON)?.props?.['variant']).toBe('soft'),
    )
    expect(labels(session)).toEqual(['Button: variant Soft'])

    await userEvent.click(browser.getByRole('combobox', { name: 'Variant' }))
    await userEvent.click(browser.getByRole('option', { name: 'Solid', exact: true }))
    await vi.waitFor(() =>
      expect(element(session, SIGN_IN_BUTTON)?.props).not.toHaveProperty('variant'),
    )
    expect(labels(session)).toEqual(['Button: variant Soft', 'Button: variant Solid'])

    // A choice of three is a segmented control.
    await userEvent.click(browser.getByRole('radio', { name: 'Large' }))
    await vi.waitFor(() => expect(element(session, SIGN_IN_BUTTON)?.props?.['size']).toBe('lg'))
    expect(labels(session).at(-1)).toBe('Button: size Large')
  })

  it('keeps the selection through undo and redo, and lets go of what is gone', async () => {
    const { session } = await open()
    await userEvent.click(await row(SIGN_IN_BUTTON))
    await userEvent.click(browser.getByRole('radio', { name: 'Large' }))
    await vi.waitFor(() => expect(labels(session)).toEqual(['Button: size Large']))
    ;(await row(SIGN_IN_BUTTON)).focus()
    await userEvent.keyboard('{Control>}z{/Control}')
    await vi.waitFor(() => expect(labels(session)).toEqual([]))
    expect(selection(session)).toEqual([SIGN_IN_BUTTON])
    await userEvent.keyboard('{Control>}{Shift>}z{/Shift}{/Control}')
    await vi.waitFor(() => expect(labels(session)).toEqual(['Button: size Large']))
    expect(selection(session)).toEqual([SIGN_IN_BUTTON])

    // A copy that an undo takes away leaves the selection, with nothing said.
    await userEvent.keyboard('{Control>}d{/Control}')
    await vi.waitFor(() => expect(labels(session).at(-1)).toBe('Duplicate Button'))
    const copy = selection(session)[0]!
    expect(copy).not.toBe(SIGN_IN_BUTTON)
    await userEvent.keyboard('{Control>}z{/Control}')
    await vi.waitFor(() => expect(selection(session)).toEqual([]))
    expect(document.querySelector('[data-mark]')).toBeNull()
  })

  it('edits an element’s text where the screen draws it: Enter keeps it, Escape does not', async () => {
    const { session } = await open()
    await userEvent.click(await row(SIGN_IN_BUTTON))
    await mark(SIGN_IN_BUTTON)
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(session.view.getSnapshot().editing).toBe(SIGN_IN_BUTTON))
    await userEvent.keyboard('Log in{Enter}')
    await vi.waitFor(() =>
      expect(element(session, SIGN_IN_BUTTON)?.props?.['label']).toBe('Log in'),
    )
    expect(labels(session)).toEqual(['Button: label “Log in”'])
    await vi.waitFor(() => expect(session.view.getSnapshot().editing).toBeNull())
    // Focus is back where the edit was asked for.
    await vi.waitFor(() =>
      expect(document.activeElement?.getAttribute('data-layer')).toBe(SIGN_IN_BUTTON),
    )

    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(session.view.getSnapshot().editing).toBe(SIGN_IN_BUTTON))
    await userEvent.keyboard('Not this{Escape}')
    await vi.waitFor(() => expect(session.view.getSnapshot().editing).toBeNull())
    expect(element(session, SIGN_IN_BUTTON)?.props?.['label']).toBe('Log in')
    expect(labels(session)).toEqual(['Button: label “Log in”'])
  })

  it('opens the text edit with a double press on the stage', async () => {
    const { session } = await open()
    await userEvent.click(await row(SIGN_IN_BUTTON))
    const button = await pointOf(SIGN_IN_BUTTON)
    await userEvent.dblClick(await marks(), { position: { ...button } })
    await vi.waitFor(() => expect(session.view.getSnapshot().editing).toBe(SIGN_IN_BUTTON))
    await userEvent.keyboard('Continue{Enter}')
    await vi.waitFor(() =>
      expect(element(session, SIGN_IN_BUTTON)?.props?.['label']).toBe('Continue'),
    )
  })

  it('names the screen in words, and renames it under its code name', async () => {
    const { session } = await open()
    const screen = await vi.waitFor(() =>
      browser.getByRole('combobox', { name: 'Screen' }).element(),
    )
    expect(screen.textContent).toContain('Sign in')
    const name = await vi.waitFor(() => browser.getByRole('textbox', { name: 'Name' }).element())
    expect((name as HTMLInputElement).value).toBe('Sign in')
    expect(document.body.textContent).toContain('In code: SignIn')
    await userEvent.clear(name)
    await vi.waitFor(() => expect(document.body.textContent).toContain('Give the screen a name.'))
    await userEvent.type(name, 'Log in')
    await vi.waitFor(() => expect(project(session).screens[SIGN_IN]!.name).toBe('LogIn'))
    expect(labels(session)).toEqual(['Rename the screen to “Log in”'])
    expect(document.body.textContent).toContain('In code: LogIn')
    await userEvent.clear(name)
    await userEvent.type(name, 'Billing')
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain('Another screen is called “Billing”.'),
    )
    expect(project(session).screens[SIGN_IN]!.name).not.toBe('Billing')
  })

  it('has no accessibility fault with something selected', async () => {
    const { page } = await open()
    await userEvent.click(await row(EMAIL_FIELD))
    await mark(EMAIL_FIELD)
    expect(await accessibilityFaults(page)).toEqual([])
  })

  it('reaches an element inside a placed block on the stage and in the layers, and inspects it', async () => {
    const { session } = await open('scr_inbox000')
    const placement = 'n_331bivsp'
    const inside = `${placement}/n_p0xmhxj2`
    // In the layers, the block's elements are rows inside its placement, by their addresses.
    await userEvent.click(await row(inside))
    await vi.waitFor(() => expect(selection(session)).toEqual([inside]))
    expect((await mark(inside)).textContent).toBe('AppShell.UserCard')
    // The inspector reads it in the block.
    await vi.waitFor(() =>
      expect(
        browser
          .getByRole('heading', { level: 3 })
          .elements()
          .map((each) => each.textContent),
      ).toContain('AppShell.UserCard'),
    )

    // On the stage, a press selects the placement, and once it is selected a press reaches inside.
    const point = await pointOf(inside)
    await userEvent.click(await row(INBOX_LIST))
    await userEvent.click(await marks(), { position: { ...point } })
    await vi.waitFor(() => expect(selection(session)).toEqual([placement]))
    await userEvent.click(await marks(), { position: { ...point } })
    await vi.waitFor(() => expect(selection(session)).toEqual([inside]))
  })
})
