import {
  applyAll,
  isNode,
  places,
  removeScreen,
  sameSpot,
  toFiles,
  type DropSpot,
  type Json,
  type Operation,
  type Project,
  type ProjectRegistry,
  type Screen,
  type ScreenElement,
  type ScreenValue,
  type SpotReading,
} from '@polymorph/project'
import { toast } from '@polymorph/react-ui'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page as browser, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import { carryBlock, carryMember, firstSpotAfter, stops } from '../drag/carry'
import { holdsContent, stageModel } from '../drag/model'
import { layerSpotAt, zoneOf } from '../drag/layers'
import { slotDragStore, type Carry } from '../drag/store'
import { fromWritten } from '../inspector/data/sources'
import { specDefaults } from '../inspector/defaults'
import { memberFields, memberOf, valueWords, type PropField } from '../inspector/fields'
import { isPlaceId, placeId, placesById } from '../screen/layers'
import { capitalised } from '../oneoff/words'
import { screenTitle } from '../screen/names'
import type { StudioSlotProps } from '../shell/slots'
import type { Session } from '../state/session'
import { cleanUp, testSession } from '../state/session.fixture'
import { loadStarter as starterFiles } from '../state/starter'
import { loadStarter } from '../starter/starter'
import { StudioPage } from '../StudioPage'
import { differences, positional } from './compare'
import { KNOWN_GAPS, type GapId, type Run } from './known-gaps'

/**
 * The rebuild law's driver: it rebuilds one of the starter project's screens from an empty screen
 * through Studio's page, the way a designer does, and hands back what the page built.
 *
 * The project is the starter without that screen, so its name is free and its blocks are there.
 * The empty screen is made with New screen, from Empty. From there every step is a press, a drag
 * or a key on the page's own controls: Insert and the layers put members in, the inspector sets
 * their props and text, the States section adds the states and their data, and Shows in picks the
 * states an element shows in. Nothing is dispatched to the project directly, except by a stand-in:
 * where the page has no way to take a step, the step is made for it with the operations it needs,
 * and the gap is named (`known-gaps.ts`), so the rest of the screen is still built and compared.
 *
 * In the `mouse` run the pointer presses, drags and chooses, and the keyboard only types words. In
 * the `keys` run nothing touches the pointer: focus moves with Tab and the arrows, as a person
 * with a keyboard alone moves it.
 */

export type { Run }

/** A gap the run met: which, on which screen, and the step it stood in for. */
export interface GapMet {
  gap: GapId
  step: string
}

export interface Rebuilt {
  /** The starter's screen. */
  target: Screen
  /** The screen the page built. */
  built: Screen
  met: GapMet[]
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** What `find` finds, once it finds it. */
function found<T>(find: () => T | null | undefined, what: string): T {
  const thing = find()
  if (thing === null || thing === undefined) throw new Error(`There is no ${what} yet.`)
  return thing
}

const settle = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))

/* -------------------------------------------------------------------------- */
/* The page                                                                   */
/* -------------------------------------------------------------------------- */

let mounted: { root: Root; host: HTMLElement } | null = null

/** Takes the page down and lets go of its session. Call it after each test. */
export async function closePage() {
  mounted?.root.unmount()
  mounted?.host.remove()
  mounted = null
  toast.dismiss()
  await cleanUp()
}

/** The starter project with one screen taken out, as the files a project folder holds. */
function starterWithout(project: Project, screen: string) {
  const removed = removeScreen(project, screen)
  if (!removed.ok) throw new Error(`The starter's screen ${screen} cannot be taken out.`)
  const done = applyAll(project, removed.ops, { registry: REGISTRY as unknown as ProjectRegistry })
  if (!done.ok) throw new Error(done.faults.map((fault) => fault.message).join('; '))
  return toFiles(done.project)
}

/** The page over the starter project without the screen `id`, and the screen as the starter has it. */
async function openWithout(id: string): Promise<{ session: Session; target: Screen }> {
  const starter = await loadStarter()
  const target = starter.screens[id]
  if (target === undefined) throw new Error(`The starter has no screen ${id}.`)
  // The session reads the starter's files through the same door it always does.
  await starterFiles()
  const files = starterWithout(starter, id)
  const { session } = testSession({ loadStarter: async () => new Map(files) })
  expect(await session.newProject({ kind: 'starter', name: starter.manifest.name })).toBe(true)
  const host = document.createElement('main')
  document.body.append(host)
  const root = createRoot(host)
  mounted = { root, host }
  flushSync(() => root.render(<StudioPage session={session} />))
  return { session, target }
}

/* -------------------------------------------------------------------------- */
/* Focus by the keys                                                          */
/* -------------------------------------------------------------------------- */

const FOCUSABLE =
  'a[href], button, input, select, textarea, iframe, summary, [tabindex], [contenteditable="true"], [contenteditable="plaintext-only"]'

/** The open modal dialog that holds Tab, if any: the last one drawn. */
function modal(): HTMLElement | null {
  const open = [
    ...document.querySelectorAll<HTMLElement>(
      'dialog[open], [role="dialog"][aria-modal="true"], [role="alertdialog"]',
    ),
  ].filter((each) => each.checkVisibility())
  return open.at(-1) ?? null
}

/** The elements Tab stops at, in order, within the open dialog if one is open. */
function tabStops(): HTMLElement[] {
  const scope = modal() ?? document.body
  const radios = new Map<string, HTMLInputElement[]>()
  const stops = [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((element) => {
    if (element.tabIndex < 0) return false
    if ((element as HTMLButtonElement).disabled === true) return false
    if (element.closest('[inert]') !== null) return false
    if (!element.checkVisibility({ checkVisibilityCSS: true })) return false
    if (element instanceof HTMLInputElement && element.type === 'radio' && element.name !== '') {
      const group = radios.get(element.name) ?? []
      group.push(element)
      radios.set(element.name, group)
    }
    return true
  })
  // A group that holds a stop of its own, such as a set of radio buttons whose focus roves, hands
  // focus to it: the two are one stop.
  const grouped = stops.filter(
    (element) =>
      !(element instanceof HTMLButtonElement || element instanceof HTMLInputElement) &&
      stops.some((other) => other !== element && element.contains(other)),
  )
  // Of a group of radio buttons, Tab stops at the checked one, or the first.
  return stops.filter((element) => {
    if (grouped.includes(element)) return false
    if (!(element instanceof HTMLInputElement) || element.type !== 'radio') return true
    const group = radios.get(element.name) ?? [element]
    const checked = group.find((radio) => radio.checked)
    return element === (checked ?? group[0])
  })
}

/** What an element is, for a failure's message. */
function described(element: Element): string {
  const name =
    element.getAttribute('aria-label') ??
    element.textContent?.trim().slice(0, 40) ??
    element.getAttribute('name') ??
    ''
  return `${element.tagName.toLowerCase()}${element.getAttribute('role') === null ? '' : `[role=${element.getAttribute('role')}]`} “${name}”`
}

/**
 * Moves focus to `target` with Tab or Shift and Tab, as many times as its place in the order asks,
 * in one run of keys. Through the screen's frame, whose stops are its own, it goes one key at a
 * time until focus is out.
 */
async function tabTo(target: HTMLElement): Promise<void> {
  for (let round = 0; round < 400; round += 1) {
    const active = document.activeElement
    // A group, such as a set of radio buttons, hands focus to one of its own.
    if (active === target || (active !== null && target.contains(active))) return
    const order = tabStops()
    // The stop is the target, or for a group the one of its own that takes focus, or the group
    // that holds the target and hands focus on.
    const to = order.findIndex(
      (stop) => stop === target || target.contains(stop) || stop.contains(target),
    )
    if (to === -1) {
      throw new Error(
        `${described(target)} is not a stop of Tab: tabindex ${target.tabIndex}, ${target.checkVisibility({ checkVisibilityCSS: true }) ? 'visible' : 'hidden'}, ${target.closest('[inert]') === null ? '' : 'inert, '}${modal() === null ? 'no dialog' : `in ${described(modal() as HTMLElement)}`}, ${order.length} stops`,
      )
    }
    const from = active instanceof HTMLElement ? order.indexOf(active) : -1
    if (active instanceof HTMLIFrameElement) {
      await userEvent.keyboard(to > order.indexOf(active) ? '{Tab}' : '{Shift>}{Tab}{/Shift}')
      continue
    }
    if (from === -1) {
      await userEvent.keyboard('{Tab}')
      continue
    }
    const forward = to > from
    const path = forward ? order.slice(from + 1, to + 1) : order.slice(to, from).reverse()
    const frame = path.findIndex((element) => element instanceof HTMLIFrameElement)
    const count = frame === -1 ? path.length : frame + 1
    await userEvent.keyboard((forward ? '{Tab}' : '{Shift>}{Tab}{/Shift}').repeat(count))
  }
  throw new Error(`Tab never reached ${described(target)}.`)
}

/* -------------------------------------------------------------------------- */
/* The two ways of working                                                     */
/* -------------------------------------------------------------------------- */

/**
 * What a person does with a control: the pointer's way in the `mouse` run, the keys' way in the
 * `keys` run. Words are typed in both: a field is reached by a press or by Tab, then filled.
 */
class Hands {
  constructor(readonly run: Run) {}

  /** Puts focus on a control: a press, or Tab to it. */
  async reach(element: HTMLElement) {
    if (this.run === 'mouse') await userEvent.click(element)
    else await tabTo(element)
  }

  /**
   * Presses a button or a row: a click, or Tab to it and Enter. It waits a frame first, so a press
   * right after the last one finds the page drawn.
   */
  async press(element: HTMLElement) {
    await settle()
    if (this.run === 'mouse') {
      await userEvent.click(element)
      return
    }
    await tabTo(element)
    await userEvent.keyboard('{Enter}')
  }

  /** Turns a switch or a checkbox: a click, or Tab to it and Space. */
  async toggle(element: HTMLElement) {
    if (this.run === 'mouse') {
      await userEvent.click(element)
      return
    }
    await tabTo(element)
    await userEvent.keyboard(' ')
  }

  /**
   * Writes words in a field, in place of what it holds. A field that takes what is typed only on
   * Enter or on leaving it, as a number field does, is given Enter.
   */
  async write(field: HTMLElement, text: string, commit = false) {
    await this.reach(field)
    await userEvent.fill(field, text)
    if (commit) await userEvent.keyboard('{Enter}')
  }

  /** Chooses an option of a select by its name. */
  async choose(trigger: HTMLElement, option: string) {
    if (this.run === 'mouse') {
      await userEvent.click(trigger)
      const item = await vi.waitFor(() =>
        found(() => optionNamed(option), `an option “${option}” in the list`),
      )
      await userEvent.click(item)
      return
    }
    await tabTo(trigger)
    await userEvent.keyboard('{Enter}')
    const list = await vi.waitFor(() => found(openList, 'an open list of options'))
    const options = () => [...list.querySelectorAll<HTMLElement>('[role="option"]')]
    const to = options().findIndex((each) => accessibleText(each) === option)
    if (to === -1) throw new Error(`The list has no option “${option}”.`)
    const highlighted = () =>
      options().findIndex(
        (each) => each === document.activeElement || each.hasAttribute('data-highlighted'),
      )
    // One arrow at a time, each once the list has moved its highlight.
    for (let step = 0; step < options().length + 2; step += 1) {
      const at = await vi.waitFor(() => {
        const index = highlighted()
        if (index === -1) throw new Error('No option has focus yet.')
        return index
      })
      if (at === to) break
      await userEvent.keyboard(to > at ? '{ArrowDown}' : '{ArrowUp}')
      await vi.waitFor(() => expect(highlighted()).not.toBe(at))
    }
    expect(accessibleText(options()[highlighted()] as HTMLElement)).toBe(option)
    await userEvent.keyboard('{Enter}')
  }

  /** Chooses an option of a combobox: its words typed to find it, then the option chosen. */
  async search(input: HTMLElement, option: string) {
    await this.write(input, option)
    if (this.run === 'mouse') {
      const item = await vi.waitFor(() =>
        found(() => optionNamed(option), `an option “${option}” in the list`),
      )
      await userEvent.click(item)
      return
    }
    // Focus stays in the field; the arrows move the option it points at.
    const active = () => {
      const id = input.getAttribute('aria-activedescendant')
      const element = id === null ? null : document.getElementById(id)
      return element === null ? null : accessibleText(element)
    }
    for (let step = 0; step < 60 && active() !== option; step += 1) {
      const before = active()
      await userEvent.keyboard('{ArrowDown}')
      await vi.waitFor(() => expect(active()).not.toBe(before))
    }
    expect(active()).toBe(option)
    await userEvent.keyboard('{Enter}')
  }

  /** Chooses an item of a menu its trigger opens. */
  async menu(trigger: HTMLElement, item: string) {
    // A menu that just closed takes a moment to let go; a press before then does not open it.
    await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).toBeNull())
    await settle()
    if (this.run === 'mouse') {
      await userEvent.click(trigger)
      const entry = await vi.waitFor(() => found(() => menuItem(item), `the menu item ${item}`))
      await userEvent.click(entry)
      return
    }
    await tabTo(trigger)
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => found(() => menuItem(item), `the menu item ${item}`))
    for (let step = 0; step < 30; step += 1) {
      const active = document.activeElement
      if (active instanceof HTMLElement && accessibleText(active) === item) break
      await userEvent.keyboard('{ArrowDown}')
      await settle()
    }
    expect(accessibleText(document.activeElement as HTMLElement)).toBe(item)
    await userEvent.keyboard('{Enter}')
  }

  /**
   * Chooses a radio button of a group by its name, or by the first words of a choice that says
   * more under its name, as a choice card does.
   */
  async radio(group: HTMLElement, name: string) {
    const radios = [...group.querySelectorAll<HTMLElement>('[role="radio"]')]
    const named = (each: HTMLElement) => accessibleText(each) === name
    const opens = (each: HTMLElement) => accessibleText(each).startsWith(name)
    const matches = radios.some(named) ? named : opens
    const target = radios.find(matches)
    if (target === undefined) throw new Error(`The group has no choice “${name}”.`)
    if (this.run === 'mouse') {
      // A choice card draws its words over its radio, so the words are what a person clicks.
      const words = target.getAttribute('aria-labelledby')?.split(/\s+/)[0]
      const label = words === undefined ? null : document.getElementById(words)
      await userEvent.click(label !== null && target.contains(label) === false ? label : target)
      await vi.waitFor(() => expect(target.getAttribute('aria-checked')).toBe('true'))
      return
    }
    // The group's Tab stop is its checked radio, or the group itself, which hands focus on.
    await tabTo(group)
    const all = () => [...group.querySelectorAll<HTMLElement>('[role="radio"]')]
    const focused = () => all().indexOf(document.activeElement as HTMLElement)
    const to = () => all().findIndex(matches)
    // One arrow at a time, each once focus has moved, which also checks the radio it reaches.
    for (let step = 0; step < radios.length + 2; step += 1) {
      const at = await vi.waitFor(() => {
        const index = focused()
        if (index === -1) throw new Error('No radio has focus yet.')
        return index
      })
      if (at === to()) break
      await userEvent.keyboard(to() > at ? '{ArrowRight}' : '{ArrowLeft}')
      await vi.waitFor(() => expect(focused()).not.toBe(at))
    }
    // Tab onto a group with no choice yet focuses its first radio without choosing it.
    if (all()[to()]?.getAttribute('aria-checked') !== 'true') await userEvent.keyboard(' ')
    await vi.waitFor(() =>
      expect(all()[to()]?.getAttribute('aria-checked'), `the choice “${name}”`).toBe('true'),
    )
  }
}

/** Whether `scope` holds an editor of a value labelled `label`, of any kind `enterValue` types. */
function hasEditor(scope: HTMLElement, label: string): boolean {
  const named = CSS.escape(label)
  if (
    scope.querySelector(
      `input[aria-label="${named}"], [role="switch"][aria-label="${named}"], [role="combobox"][aria-label="${named}"]`,
    ) !== null
  ) {
    return true
  }
  const buttons = [...scope.querySelectorAll<HTMLElement>('button')]
  if (
    buttons.some(
      (each) =>
        accessibleText(each) === `Add an item to ${label}` ||
        accessibleText(each) === `Edit the rows of ${label}` ||
        (each.hasAttribute('aria-expanded') && accessibleText(each) === label),
    )
  ) {
    return true
  }
  return [...scope.querySelectorAll<HTMLElement>('textarea')].some(
    (each) => labelOf(each) === label,
  )
}

/** The words a control is named by: its label, or its text. */
function accessibleText(element: Element): string {
  const labelled = element.getAttribute('aria-labelledby')
  if (labelled !== null) {
    return labelled
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim()
  }
  return (element.getAttribute('aria-label') ?? element.textContent ?? '').trim()
}

const openList = () =>
  [...document.querySelectorAll<HTMLElement>('[role="listbox"]')].find((each) =>
    each.checkVisibility(),
  ) ?? null

const menuItem = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
    (each) => accessibleText(each) === name && each.checkVisibility(),
  ) ?? null

/** The value a cell's control shows, as the data holds it. */
function cellValue(cell: HTMLElement): Json | undefined {
  if (cell.getAttribute('role') === 'switch') return cell.getAttribute('aria-checked') === 'true'
  if (cell instanceof HTMLInputElement) return cell.value
  return undefined
}

/** Whether two values of data are the same, keys in any order. */
function same(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => same(item, b[index]))
  }
  if (isRecord(a) && isRecord(b)) {
    const keys = Object.keys(a)
    return keys.length === Object.keys(b).length && keys.every((key) => same(a[key], b[key]))
  }
  return a === b
}

const optionNamed = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (each) => accessibleText(each) === name && each.checkVisibility(),
  ) ?? null

/* -------------------------------------------------------------------------- */
/* What a target's prop holds                                                 */
/* -------------------------------------------------------------------------- */

const isBinding = (value: unknown): value is { $: string } =>
  isRecord(value) && typeof value['$'] === 'string' && Object.keys(value).length === 1

const isForm = (value: unknown) =>
  isRecord(value) &&
  (typeof value['$each'] === 'string' ||
    typeof value['$when'] === 'string' ||
    isRecord(value['$object']))

/** The gap a prop held by value forms stands for: a repeat, a choice, or a group of fields. */
function formGap(value: unknown): GapId {
  const forms = (Array.isArray(value) ? value : [value]).filter(isRecord)
  if (forms.some((form) => typeof form['$each'] === 'string')) return 'repeat'
  if (forms.some((form) => typeof form['$when'] === 'string')) return 'choose'
  return holdsNode(value) ? 'object-with-elements' : 'structured-data'
}

type Adjustment = { kind: 'density'; value: string } | { kind: 'tone' }

/**
 * The look a one-off scope gives the one element inside it, which the inspector's Adjust asks
 * for: a density, or the opposite tone. `null` for any other element.
 */
function adjustment(element: ScreenElement): Adjustment | null {
  if (element.exception?.rung !== 2) return null
  if ((element.children ?? []).filter(isNode).length !== 1) return null
  const value = element.props?.['value']
  if (element.component === 'DensityScope' && typeof value === 'string') {
    return { kind: 'density', value }
  }
  if (element.component === 'ToneScope') return { kind: 'tone' }
  return null
}

/** Whether a value holds a node anywhere inside it. */
function holdsNode(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(holdsNode)
  if (!isRecord(value)) return false
  if (isNode(value)) return true
  return Object.values(value).some(holdsNode)
}

/** The items of a list at a seat as an element holds it: its children, a prop's list or one value. */
function itemsAt(element: ScreenElement, slot: string | undefined): readonly unknown[] {
  if (slot === undefined) return element.children ?? []
  const held = element.props?.[slot]
  if (held === undefined) return []
  return Array.isArray(held) ? held : [held]
}

/** The ids of the nodes in a list. */
const nodeIds = (items: readonly unknown[]) =>
  items.flatMap((item) => (isNode(item) && typeof item.id === 'string' ? [item.id] : []))

/* -------------------------------------------------------------------------- */
/* The run                                                                    */
/* -------------------------------------------------------------------------- */

/** Rebuilds the starter's screen `id` through the page, in the run `run`. */
export async function rebuild(file: string, id: string, run: Run): Promise<Rebuilt> {
  const { session, target } = await openWithout(id)
  const work = new Rebuild(session, new Hands(run), target, file)
  await work.all()
  return { target, built: work.screen, met: work.met }
}

class Rebuild {
  /** Each node of the target by the id the page gave its copy. */
  readonly ids = new Map<string, string>()
  /** Each state of the target by the id the page gave its copy. */
  readonly states = new Map<string, string>()
  readonly met: GapMet[] = []
  private screenId = ''

  constructor(
    readonly session: Session,
    readonly hands: Hands,
    readonly target: Screen,
    readonly file: string,
  ) {}

  get project(): Project {
    return found(() => this.session.store.getSnapshot().project, 'project')
  }

  get screen(): Screen {
    return found(() => this.project.screens[this.screenId], 'built screen')
  }

  get title() {
    return screenTitle(this.target.name)
  }

  /** The slot every part of the page is handed, for reading what the page reads. */
  get slot(): StudioSlotProps {
    return {
      project: this.project,
      writable: true,
      dispatch: this.session.store.dispatch,
      view: this.session.view.getSnapshot(),
      setView: this.session.view.set,
      registry: REGISTRY,
    }
  }

  /** The built element that stands for a target's node. */
  built(targetId: string): ScreenElement {
    const id = found(() => this.ids.get(targetId), `copy of ${targetId}`)
    const place = placesById(this.screen).get(id)
    return found(() => place?.node as ScreenElement | undefined, `element ${id}`)
  }

  /** The newest step of the history, to tell when the next one is made. */
  lastStep(): unknown {
    return this.session.store.getSnapshot().history.past.at(-1)
  }

  /** Waits for a step after `mark`. The history keeps its newest steps only, so it is not counted. */
  async nextStep(mark: unknown) {
    await vi.waitFor(() => expect(this.lastStep()).not.toBe(mark))
  }

  /** The history's labels, newest last. */
  labels() {
    return this.session.store.getSnapshot().history.past.map((entry) => entry.label)
  }

  async all() {
    await this.newScreen()
    await this.purpose()
    this.data()
    await this.addStates()
    await this.tree()
    await this.showIn()
    this.dropSamples()
    await this.stateData()
  }

  /* ------------------------------- stand-ins ------------------------------- */

  /** Names a gap, and makes its step with `ops` so the rest of the screen can be built. */
  standIn(gap: GapId, step: string, ops: Operation[]) {
    this.met.push({ gap, step })
    if (ops.length === 0) return
    const done = this.session.store.dispatch(ops, { label: `Stand-in: ${step}` })
    if (!done.ok) {
      throw new Error(
        `The stand-in for “${step}” is refused: ${done.faults.map((fault) => fault.message).join('; ')}`,
      )
    }
  }

  /* --------------------------------- page ---------------------------------- */

  region(name: string): HTMLElement {
    return browser.getByRole('region', { name }).element() as HTMLElement
  }

  async inInspector<T extends HTMLElement>(
    find: (inspector: HTMLElement) => T | null,
    what: string,
  ) {
    return vi.waitFor(() => found(() => find(this.region('Inspector')), what), { timeout: 4000 })
  }

  /** The layers' row of a built node. */
  async row(id: string): Promise<HTMLElement> {
    return vi.waitFor(() =>
      found(() => document.querySelector<HTMLElement>(`[data-layer="${id}"]`), `layer ${id}`),
    )
  }

  /** Selects one built node, from the layers. */
  async select(id: string) {
    const selected = () => this.session.view.getSnapshot().selection
    if (selected().length === 1 && selected()[0] === id) return
    const row = await this.row(id)
    if (this.hands.run === 'mouse') {
      await userEvent.click(row)
    } else {
      const tree = found(() => row.closest<HTMLElement>('[role="tree"]'), 'the layers')
      if (!tree.contains(document.activeElement)) {
        const stop = found(
          () => tree.querySelector<HTMLElement>('[data-layer][tabindex="0"]'),
          'the layers’ tab stop',
        )
        await tabTo(stop)
      }
      // The rows change as the selection follows focus, since a selected element shows its
      // empty places, so the arrows go in runs until focus is on the row.
      for (let round = 0; round < 20; round += 1) {
        const rows = [...tree.querySelectorAll<HTMLElement>('[data-layer]')]
        const at = rows.indexOf(document.activeElement as HTMLElement)
        const to = rows.findIndex((each) => each.dataset['layer'] === id)
        if (to === at) break
        await userEvent.keyboard((to > at ? '{ArrowDown}' : '{ArrowUp}').repeat(Math.abs(to - at)))
        await settle()
      }
      expect(document.activeElement?.getAttribute('data-layer')).toBe(id)
      // A key on a row that is focused but not selected selects it.
      if (!(selected().length === 1 && selected()[0] === id)) await userEvent.keyboard(' ')
    }
    await vi.waitFor(() => expect(selected()).toEqual([id]))
  }

  /** Selects nothing, so the inspector shows the screen itself. */
  async selectScreen() {
    if (this.session.view.getSnapshot().selection.length === 0) return
    const root = this.screen.root.id
    await this.select(root)
    // Escape at the outermost element selects the screen.
    if (this.hands.run === 'mouse') {
      await userEvent.click(await this.row(root))
      await userEvent.keyboard('{Escape}')
    } else {
      await userEvent.keyboard('{Escape}')
    }
    await vi.waitFor(() => expect(this.session.view.getSnapshot().selection).toEqual([]))
  }

  /* ------------------------------ the screen ------------------------------- */

  async newScreen() {
    const before = new Set(Object.keys(this.project.screens))
    const button = await vi.waitFor(
      () =>
        browser.getByRole('button', { name: 'New screen', exact: true }).element() as HTMLElement,
    )
    await this.hands.press(button)
    const dialog = await vi.waitFor(
      () => browser.getByRole('dialog', { name: 'New screen' }).element() as HTMLElement,
    )
    const name = dialog.querySelector<HTMLInputElement>('input[maxlength="80"]')
    await this.hands.write(
      found(() => name, 'the new screen’s name'),
      this.title,
    )
    const add = browser.getByRole('button', { name: 'Add screen' }).element() as HTMLElement
    await this.hands.press(add)
    const id = await vi.waitFor(() =>
      found(
        () => Object.keys(this.project.screens).find((each) => !before.has(each)),
        'new screen',
      ),
    )
    this.screenId = id
    expect(this.screen.name).toBe(this.target.name)
    await vi.waitFor(() => expect(this.session.view.getSnapshot().screen).toBe(id))
  }

  async purpose() {
    if (this.target.purpose === this.screen.purpose) return
    await this.selectScreen()
    const field = await this.inInspector(
      (inspector) =>
        [...inspector.querySelectorAll<HTMLElement>('textarea')].find(
          (each) => labelOf(each) === 'What it’s for',
        ) ?? null,
      'the screen’s purpose field',
    )
    await this.hands.write(field, this.target.purpose)
    await vi.waitFor(() => expect(this.screen.purpose).toBe(this.target.purpose))
  }

  /** The screen's inputs and named types: no part of the page adds them. */
  data() {
    const ops: Operation[] = []
    if (this.target.inputs.length > 0) {
      ops.push({
        type: 'screen.set',
        id: this.screenId,
        field: 'inputs',
        value: this.target.inputs,
      })
    }
    if (this.target.types !== undefined) {
      ops.push({ type: 'screen.set', id: this.screenId, field: 'types', value: this.target.types })
    }
    if (ops.length > 0) this.standIn('screen-data', 'Give the screen its data and actions', ops)
  }

  /* -------------------------------- states --------------------------------- */

  async addStates() {
    for (const state of this.target.states ?? []) {
      await this.selectScreen()
      const add = await this.inInspector(
        (inspector) =>
          [...inspector.querySelectorAll<HTMLElement>('button')].find(
            (each) => accessibleText(each) === 'Add a state',
          ) ?? null,
        'Add a state',
      )
      await this.hands.press(add)
      const dialog = await vi.waitFor(
        () => browser.getByRole('dialog', { name: 'Add a state' }).element() as HTMLElement,
      )
      const name = found(() => dialog.querySelector<HTMLInputElement>('input'), 'the state’s name')
      await this.hands.write(name, state.name)
      const start = dialog.querySelector<HTMLElement>('[role="combobox"]')
      if (start !== null) await this.hands.choose(start, 'No state: sample data')
      const before = new Set((this.screen.states ?? []).map((each) => each.id))
      const button = [...dialog.querySelectorAll<HTMLElement>('button')].find(
        (each) => accessibleText(each) === 'Add',
      )
      await this.hands.press(found(() => button, 'the dialog’s Add'))
      const added = await vi.waitFor(() =>
        found(
          () => (this.screen.states ?? []).find((each) => !before.has(each.id)),
          `the state “${state.name}”`,
        ),
      )
      expect(added.name).toBe(state.name)
      this.states.set(state.id, added.id)
    }
  }

  /**
   * The data of each state, typed in the States section's editors, one input at a time. A value
   * every state holds alike is typed once with "Change every state" on; the rest state by state.
   */
  async stateData() {
    const states = this.target.states ?? []
    for (const input of this.target.inputs) {
      const name = input.name
      if (!states.some((state) => name in state.data)) continue
      for (const [index, state] of states.entries()) {
        const id = found(() => this.states.get(state.id), `copy of the state ${state.name}`)
        const want = state.data[name]
        if (same(this.stateData_(id)[name], want)) continue
        const alike = states.every((other) => same(other.data[name], want))
        await this.selectScreen()
        await this.showState(state.name, id)
        await this.everyState(alike && index === 0)
        const reason =
          want === undefined
            ? 'data-take-out'
            : await this.enterValue(
                this.region('Inspector'),
                screenTitle(name),
                want,
                () => this.stateData_(id)[name],
              )
        if (reason !== null || !same(this.stateData_(id)[name], want)) {
          const states_ = alike && index === 0 ? states : [state]
          this.standIn(reason ?? 'data-editor', `${state.name}: ${name}`, [
            ...states_.map((each): Operation => {
              const copy = this.states.get(each.id) as string
              const data = { ...this.stateData_(copy) }
              if (want === undefined) delete data[name]
              else data[name] = want
              return { type: 'state.set', screen: this.screenId, id: copy, data }
            }),
          ])
        }
      }
    }
  }

  /** The data of a built state, by its id. */
  stateData_(id: string): Record<string, Json> {
    return (this.screen.states ?? []).find((each) => each.id === id)?.data ?? {}
  }

  /** Turns "Change every state" on or off, when the screen has more than one state. */
  async everyState(on: boolean) {
    if ((this.screen.states ?? []).length < 2) return
    const toggle = await this.inInspector(
      (inspector) =>
        [...inspector.querySelectorAll<HTMLElement>('[role="switch"]')].find(
          (each) => labelOf(each) === 'Change every state',
        ) ?? null,
      'Change every state',
    )
    if ((toggle.getAttribute('aria-checked') === 'true') !== on) await this.hands.toggle(toggle)
  }

  /**
   * Types a value in the editor labelled `label` inside `scope`, as the editor takes it: a field, a
   * switch or a list of choices for a plain value; a field per item for a list of plain values;
   * the rows dialog for a list of objects; the fields of an object; JSON text for a value Studio
   * cannot read. Returns `null` once typed, or the gap that stops it.
   */
  async enterValue(
    scope: HTMLElement,
    label: string,
    want: Json,
    read: () => Json | undefined,
  ): Promise<GapId | null> {
    const plain = scope.querySelector<HTMLElement>(
      `input[aria-label="${CSS.escape(label)}"], [role="switch"][aria-label="${CSS.escape(label)}"], [role="combobox"][aria-label="${CSS.escape(label)}"]`,
    )
    if (plain !== null) {
      // A state's field left empty takes the sample, so empty words cannot be held there.
      if (want === '') return 'data-nothing'
      return this.enterPlain(plain, want)
    }
    // An empty list on purpose: the sample the canvas shows is written, then its rows taken out.
    const start = [...scope.querySelectorAll<HTMLElement>('button')].find(
      (each) => accessibleText(each) === `Start ${label} from a sample`,
    )
    if (Array.isArray(want) && want.length === 0 && read() === undefined && start !== undefined) {
      await this.hands.press(start)
      await vi.waitFor(() => expect(read()).toBeDefined())
    }
    const buttons = [...scope.querySelectorAll<HTMLElement>('button')]
    const addItem = buttons.find((each) => accessibleText(each) === `Add an item to ${label}`)
    if (addItem !== undefined) return this.enterItems(scope, label, want, read)
    const rows = buttons.find((each) => accessibleText(each) === `Edit the rows of ${label}`)
    if (rows !== undefined) return this.enterRows(rows, label, want)
    const fields = buttons.find(
      (each) => each.hasAttribute('aria-expanded') && accessibleText(each) === label,
    )
    if (fields !== undefined) return this.enterFields(fields, label, want, read)
    const json = [...scope.querySelectorAll<HTMLElement>('textarea')].find(
      (each) => labelOf(each) === label,
    )
    if (json !== undefined) {
      await this.hands.write(json, JSON.stringify(want))
      // It is read when the field loses focus.
      if (this.hands.run === 'mouse') await userEvent.click(this.region('Inspector'))
      else await userEvent.keyboard('{Tab}')
      return null
    }
    throw new Error(`There is no editor for ${label}.`)
  }

  /** A plain value in its control. */
  async enterPlain(control: HTMLElement, want: Json): Promise<GapId | null> {
    if (want === null) return 'data-nothing'
    if (control.getAttribute('role') === 'switch') {
      // A switch shows off for a value not written yet; turned on and off, it writes off.
      if ((control.getAttribute('aria-checked') === 'true') === want) {
        await this.hands.toggle(control)
        await settle()
      }
      await this.hands.toggle(control)
      return null
    }
    if (control.getAttribute('role') === 'combobox' && !(control instanceof HTMLInputElement)) {
      await this.hands.choose(control, String(want))
      return null
    }
    if (typeof want === 'object') return 'data-editor'
    await this.hands.write(control, String(want), typeof want === 'number')
    return null
  }

  /** A list of plain values: items added or removed to its length, then each typed. */
  async enterItems(
    scope: HTMLElement,
    label: string,
    want: Json,
    read: () => Json | undefined,
  ): Promise<GapId | null> {
    if (!Array.isArray(want)) return 'data-editor'
    const count = () => {
      const now = read()
      return Array.isArray(now) ? now.length : 0
    }
    while (count() < want.length) {
      const before = count()
      const add = [...scope.querySelectorAll<HTMLElement>('button')].find(
        (each) => accessibleText(each) === `Add an item to ${label}`,
      )
      await this.hands.press(found(() => add, `Add an item to ${label}`))
      await vi.waitFor(() => expect(count()).toBe(before + 1))
    }
    while (count() > want.length) {
      const before = count()
      const menu = [...scope.querySelectorAll<HTMLElement>('button')].find(
        (each) => accessibleText(each) === `Actions for item ${before} of ${label}`,
      )
      await this.hands.menu(
        found(() => menu, `the menu of item ${before}`),
        'Remove',
      )
      await vi.waitFor(() => expect(count()).toBe(before - 1))
    }
    for (const [index, item] of want.entries()) {
      const now = read()
      if (Array.isArray(now) && same(now[index], item)) continue
      const field = await vi.waitFor(() =>
        found(
          () =>
            scope.querySelector<HTMLElement>(
              `[aria-label="${CSS.escape(`${label}, item ${index + 1}`)}"]`,
            ),
          `item ${index + 1} of ${label}`,
        ),
      )
      const gap = await this.enterPlain(field, item)
      if (gap !== null) return gap
    }
    return null
  }

  /** A list of objects, in its rows dialog: rows added or removed to its length, then each cell. */
  async enterRows(open: HTMLElement, label: string, want: Json): Promise<GapId | null> {
    if (!Array.isArray(want)) return 'data-editor'
    await this.hands.press(open)
    const dialog = await vi.waitFor(
      () => browser.getByRole('dialog', { name: `Rows of ${label}` }).element() as HTMLElement,
    )
    const rowCount = () => dialog.querySelectorAll('tbody tr').length
    let gap: GapId | null = null
    while (rowCount() < want.length) {
      const before = rowCount()
      const add = [...dialog.querySelectorAll<HTMLElement>('button')].find(
        (each) => accessibleText(each) === 'Add a row',
      )
      await this.hands.press(found(() => add, 'Add a row'))
      await vi.waitFor(() => expect(rowCount()).toBe(before + 1))
    }
    while (rowCount() > want.length) {
      const before = rowCount()
      const menu = [...dialog.querySelectorAll<HTMLElement>('button')].find(
        (each) => accessibleText(each) === `Actions for row ${before}`,
      )
      await this.hands.menu(
        found(() => menu, `the menu of row ${before}`),
        'Remove',
      )
      await vi.waitFor(() => expect(rowCount()).toBe(before - 1))
    }
    const columns = () =>
      [...dialog.querySelectorAll('thead th')].map((cell) => cell.textContent?.trim() ?? '')
    // A column no row holds yet is added from "Add a column".
    for (const column of new Set(want.flatMap((row) => (isRecord(row) ? Object.keys(row) : [])))) {
      if (columns().includes(column)) continue
      const add = [...dialog.querySelectorAll<HTMLElement>('button')].find(
        (each) => accessibleText(each) === `Add a column to ${label}`,
      )
      if (add === undefined) continue
      await this.hands.menu(add, column)
      await vi.waitFor(() => expect(columns()).toContain(column))
    }
    for (const [index, row] of want.entries()) {
      if (!isRecord(row)) {
        gap ??= 'data-editor'
        continue
      }
      for (const [column, value] of Object.entries(row)) {
        if (!columns().includes(column)) {
          gap ??= 'data-column'
          continue
        }
        const cell = dialog.querySelector<HTMLElement>(
          `[aria-label="${CSS.escape(`${column}, row ${index + 1}`)}"]`,
        )
        if (cell === null) {
          gap ??= 'data-cell'
          continue
        }
        if (cellValue(cell) === value) continue
        const stopped = await this.enterPlain(cell, value)
        if (stopped !== null) gap ??= stopped
      }
    }
    // A cell the row does not hold, such as one a new row starts with, is emptied once every row
    // holds its own: a column that no row holds any longer goes.
    for (const [index, row] of want.entries()) {
      if (!isRecord(row)) continue
      for (const column of columns()) {
        if (column === 'Actions' || column in row) continue
        const cell = dialog.querySelector<HTMLElement>(
          `[aria-label="${CSS.escape(`${column}, row ${index + 1}`)}"]`,
        )
        if (cell instanceof HTMLInputElement && cell.value !== '') {
          await this.hands.write(cell, '')
        } else if (
          cell?.getAttribute('role') === 'combobox' &&
          !['', 'Not set'].includes(cell.textContent?.trim() ?? '')
        ) {
          // A choice the row may leave out is set back to "Not set".
          await this.hands.choose(cell, 'Not set')
        }
      }
    }
    const done = [...dialog.querySelectorAll<HTMLElement>('button')].find(
      (each) => accessibleText(each) === 'Done',
    )
    await this.hands.press(found(() => done, 'Done'))
    await vi.waitFor(() => expect(dialog.isConnected && dialog.checkVisibility()).toBe(false))
    return gap
  }

  /** An object's fields, opened from its disclosure: each field typed as its own value. */
  async enterFields(
    disclosure: HTMLElement,
    label: string,
    want: Json,
    read: () => Json | undefined,
  ): Promise<GapId | null> {
    if (!isRecord(want)) return 'data-editor'
    if (disclosure.getAttribute('aria-expanded') !== 'true') await this.hands.press(disclosure)
    const region = await vi.waitFor(() => {
      const id = disclosure.getAttribute('aria-controls')
      return found(
        () => (id === null ? null : document.getElementById(id)),
        `the fields of ${label}`,
      )
    })
    let gap: GapId | null = null
    for (const [field, value] of Object.entries(want)) {
      const now = read()
      if (isRecord(now) && same(now[field], value)) continue
      if (!isRecord(now) || !(field in now)) {
        const add = [...region.querySelectorAll<HTMLElement>('button')].find(
          (each) => accessibleText(each) === `Add a field to ${label}`,
        )
        if (add !== undefined) {
          await this.hands.menu(add, field)
          await vi.waitFor(() => {
            const held = read()
            expect(isRecord(held) && field in held).toBe(true)
          })
        }
      }
      const stopped = await this.enterValue(region, field, value as Json, () => {
        const held = read()
        return isRecord(held) ? held[field] : undefined
      })
      if (stopped !== null) gap ??= stopped
    }
    return gap
  }

  /** Shows a state, from the States section's list. */
  async showState(name: string, id: string) {
    if (this.session.view.getSnapshot().state === id) return
    const states = this.screen.states ?? []
    if (states[0]?.id === id && this.session.view.getSnapshot().state === null) return
    const list = await this.inInspector(
      (inspector) =>
        inspector.querySelector<HTMLElement>(`[aria-label="States of ${CSS.escape(this.title)}"]`),
      'the list of states',
    )
    const row = [...list.querySelectorAll<HTMLElement>('li')].find(
      (each) => each.querySelector('button')?.textContent?.startsWith(name) === true,
    )
    await this.hands.press(found(() => row?.querySelector('button'), `the state ${name}`))
    await vi.waitFor(() => expect(this.session.view.getSnapshot().state).toBe(id))
  }

  /* ------------------------------ the elements ----------------------------- */

  async tree() {
    const root = this.target.root
    const stack = this.screen.root
    if (root.component === stack.component) {
      this.ids.set(root.id, stack.id)
    } else {
      const id = await this.insert(root.component, { parent: stack.id, index: 0 }, root)
      await this.ungroup(stack.id)
      this.ids.set(root.id, id)
    }
    await this.build(root)
  }

  /** Takes an element out and keeps what it holds in its place. */
  async ungroup(id: string) {
    await this.select(id)
    const mark = this.lastStep()
    if (this.hands.run === 'mouse') {
      const button = await this.inInspector(
        (inspector) =>
          [...inspector.querySelectorAll<HTMLElement>('button')].find(
            (each) => accessibleText(each) === 'Ungroup',
          ) ?? null,
        'Ungroup',
      )
      await userEvent.click(button)
    } else {
      await userEvent.keyboard('{ControlOrMeta>}{Shift>}g{/Shift}{/ControlOrMeta}')
    }
    await this.nextStep(mark)
  }

  /** Builds a target element's props, text and content on its copy, then each element inside. */
  async build(target: ScreenElement) {
    const id = found(() => this.ids.get(target.id), `copy of ${target.id}`)
    await this.props(target)
    await this.text(target)
    for (const slot of this.slotsOf(target)) {
      await this.place(target, slot)
    }
    await this.dropSeeds(target)
    if (this.ids.get(target.id) !== id) throw new Error(`${target.id} lost its copy.`)
  }

  /** The node-holding places a target element fills: its props that hold nodes, then children. */
  slotsOf(target: ScreenElement): (string | undefined)[] {
    const slots: (string | undefined)[] = []
    for (const [name, value] of Object.entries(target.props ?? {})) {
      if (this.holdsPlaceItems(target.component, name, value)) slots.push(name)
    }
    if ((target.children ?? []).some((child) => typeof child !== 'string')) slots.push(undefined)
    return slots
  }

  /** Whether a prop's value is items of a place: a node, or a list that holds one. */
  holdsPlaceItems(_member: string, _name: string, value: unknown): boolean {
    if (isNode(value)) return true
    return Array.isArray(value) && value.some((item) => isNode(item))
  }

  /** The props of a target element, set on its copy through the inspector. */
  async props(target: ScreenElement) {
    const id = this.ids.get(target.id) as string
    const member = memberOf(REGISTRY as unknown as ProjectRegistry, target.component)
    const fields = member === undefined ? [] : memberFields(member).fields
    const defaults =
      member?.spec === undefined || member.spec === null
        ? new Map<string, string>()
        : await specDefaults(member.spec)
    for (const [name, value] of Object.entries(target.props ?? {})) {
      if (this.holdsPlaceItems(target.component, name, value)) continue
      const step = `${target.component} ${name}`
      const current = () => this.built(target.id).props?.[name]
      if (JSON.stringify(current()) === JSON.stringify(value)) continue
      if (isBinding(value)) {
        this.standIn('bind', `${step}: bind to ${value.$}`, [this.setProp(id, name, value)])
        continue
      }
      if (isForm(value) || (Array.isArray(value) && value.some(isForm))) {
        const data = holdsNode(value) ? undefined : fromWritten(value as ScreenValue)
        const typed = data === undefined ? null : await this.propData(id, name, data)
        if (data === undefined || typed !== null) {
          const why = typed === null ? '' : ` (${typed})`
          this.standIn(formGap(value), `${step}${why}`, [this.setProp(id, name, value)])
        }
        continue
      }
      const field = fields.find((each) => each.name === name)
      if (
        field === undefined ||
        !(typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
      ) {
        this.standIn(
          this.noControlGap(target.component, name, value),
          `${step}: ${JSON.stringify(value)}`,
          [this.setProp(id, name, value)],
        )
        continue
      }
      if (defaults.get(name) === String(value)) {
        this.standIn('default-written', `${step}: ${JSON.stringify(value)}`, [
          this.setProp(id, name, value),
        ])
        continue
      }
      await this.select(id)
      await this.field(field, value)
      await vi.waitFor(() => expect(current()).toEqual(value), { timeout: 4000 })
    }
  }

  /**
   * Data an element holds itself, such as a chart's series, typed in the Data section's editor for
   * the prop. The section lists such a prop once the element holds a value for it, as a new
   * element holds its sample. Returns `null` once typed, or why not.
   */
  async propData(id: string, name: string, want: Json): Promise<string | null> {
    const held = (placesById(this.screen).get(id)?.node as ScreenElement).props?.[name]
    // A prop bound to sample data is edited as the screen's data, not as the element's own.
    if (isBinding(held)) return 'shows sample data'
    await this.select(id)
    const scope = this.region('Inspector')
    const label = screenTitle(name)
    if (!hasEditor(scope, label)) return 'not listed until the element holds one'
    const read = () =>
      fromWritten((placesById(this.screen).get(id)?.node as ScreenElement).props?.[name])
    const stopped = await this.enterValue(scope, label, want, read)
    if (stopped !== null) return stopped
    return same(read(), want) ? null : 'differs'
  }

  /** Which gap a prop with no control is: words in a place for elements, or another value. */
  noControlGap(member: string, name: string, value: unknown): GapId {
    const fields = memberOf(REGISTRY as unknown as ProjectRegistry, member)
    const place =
      fields === undefined
        ? undefined
        : memberFields(fields).places.find((each) => each.name === name)
    if (place !== undefined && typeof value === 'string') return 'words-in-place'
    return 'no-control'
  }

  setProp(id: string, name: string, value: unknown): Operation {
    return {
      type: 'element.setProp',
      screen: this.screenId,
      id,
      name,
      value: value as ScreenValue,
    }
  }

  /** Sets one prop with its control in the inspector. */
  async field(field: PropField, value: string | number | boolean) {
    if (field.group === 'behaviour' || field.group === 'accessibility') await this.openMore()
    const control = field.control
    const words = field.words
    if (control.kind === 'text' || control.kind === 'number') {
      const input = await this.inInspector(
        (inspector) => labelled(inspector, words, 'input'),
        `the field ${words}`,
      )
      await this.hands.write(input, String(value), control.kind === 'number')
      return
    }
    if (control.kind === 'switch') {
      const toggle = await this.inInspector(
        (inspector) =>
          [...inspector.querySelectorAll<HTMLElement>('[role="switch"]')].find(
            (each) => accessibleText(each) === words || labelOf(each) === words,
          ) ?? null,
        `the switch ${words}`,
      )
      if ((toggle.getAttribute('aria-checked') === 'true') !== value)
        await this.hands.toggle(toggle)
      return
    }
    if (control.kind === 'search') {
      const input = await this.inInspector(
        (inspector) => labelled(inspector, words, 'input[role="combobox"]'),
        `the search ${words}`,
      )
      await this.hands.search(input, valueWords(value))
      return
    }
    const group = await this.inInspector(
      (inspector) =>
        [...inspector.querySelectorAll<HTMLElement>('[role="radiogroup"]')].find(
          (each) => accessibleText(each) === words,
        ) ?? labelled(inspector, words, '[role="combobox"]'),
      `the choice ${words}`,
    )
    if (group.getAttribute('role') === 'radiogroup') {
      await this.hands.radio(group, valueWords(value))
    } else {
      await this.hands.choose(group, valueWords(value))
    }
  }

  /** Opens the inspector's "More", where the props for what a member does are. */
  async openMore() {
    const more = await this.inInspector(
      (inspector) =>
        [...inspector.querySelectorAll<HTMLElement>('button[aria-expanded]')].find((each) =>
          /^More\b/.test(accessibleText(each)),
        ) ?? null,
      'More',
    )
    if (more.getAttribute('aria-expanded') !== 'true') await this.hands.press(more)
  }

  /** The text a target element holds as its children, typed in the inspector's Text field. */
  async text(target: ScreenElement) {
    const words = (target.children ?? []).filter(
      (child): child is string => typeof child === 'string',
    )
    if (words.length === 0) return
    const id = this.ids.get(target.id) as string
    const children = target.children ?? []
    if (words.length > 1 || children.length > 1) {
      // Text beside elements: built once the elements are in (`dropSeeds`).
      return
    }
    const text = words[0] as string
    const current = () => this.built(target.id).children ?? []
    if (JSON.stringify(current()) === JSON.stringify([text])) return
    await this.select(id)
    const field = await this.inInspector(
      (inspector) =>
        [...inspector.querySelectorAll<HTMLElement>('textarea')].find(
          (each) => labelOf(each) === 'Text',
        ) ?? null,
      `the Text field of ${target.component}`,
    )
    await this.hands.write(field, text)
    await vi.waitFor(() => expect(current()).toEqual([text]))
  }

  /** The items of one place of a target element, each put in its copy in order. */
  async place(target: ScreenElement, slot: string | undefined) {
    const items = itemsAt(target, slot)
    for (const item of items) {
      const parent = this.built(target.id)
      const spot: DropSpot = {
        parent: parent.id,
        ...(slot === undefined ? {} : { slot }),
        index: itemsAt(parent, slot).length,
      }
      if (isNode(item) && 'component' in item) {
        const element = item as ScreenElement
        const wish = adjustment(element)
        if (wish !== null) {
          await this.adjusted(element, spot, wish)
          continue
        }
        const id = await this.insert(element.component, spot, element)
        this.ids.set(element.id, id)
        await this.build(element)
      } else if (isNode(item)) {
        const placed = item as { $block: string; id: string }
        const id = await this.placeBlock(placed.$block, spot)
        this.ids.set(placed.id, id)
      }
      // Words and forms beside the nodes are put in by `dropSeeds`, once the nodes are in.
    }
  }

  /**
   * A one-off scope around one element, made as a designer makes it: the element is built in its
   * place, then the inspector's Adjust asks for the look, and the one-off question puts it just
   * here with the target's reason. The scope's other props are set after.
   */
  async adjusted(target: ScreenElement, spot: DropSpot, wish: Adjustment) {
    const inner = found(
      () => (target.children ?? []).find((child): child is ScreenElement => isNode(child)),
      `the element inside ${target.component}`,
    )
    const id = await this.insert(inner.component, spot, inner)
    this.ids.set(inner.id, id)
    await this.build(inner)
    await this.select(id)
    const mark = this.lastStep()
    if (wish.kind === 'density') {
      const choice = await this.inInspector(
        (inspector) => labelled(inspector, 'Density', '[role="combobox"]'),
        'the Density choice of Adjust',
      )
      await this.hands.choose(choice, capitalised(wish.value))
    } else {
      const button = await this.inInspector(
        (inspector) =>
          [...inspector.querySelectorAll<HTMLElement>('button')].find(
            (each) => accessibleText(each) === 'Show in the opposite tone',
          ) ?? null,
        'Show in the opposite tone',
      )
      await this.hands.press(button)
    }
    const dialog = await vi.waitFor(() => found(modal, 'the one-off question'))
    const where = found(
      () => dialog.querySelector<HTMLElement>('[role="radiogroup"]'),
      'Where the change goes',
    )
    await this.hands.radio(where, 'Just here')
    const why = found(
      () =>
        [...dialog.querySelectorAll<HTMLElement>('textarea')].find((each) =>
          labelOf(each)?.startsWith('Why'),
        ),
      'the field Why',
    )
    await this.hands.write(why, target.exception?.because ?? '')
    const make = found(
      () =>
        [...dialog.querySelectorAll<HTMLElement>('button')].find(
          (each) => accessibleText(each) === 'Make the change',
        ),
      'Make the change',
    )
    await this.hands.press(make)
    await this.nextStep(mark)
    const scope = found(
      () => placesById(this.screen).get(id)?.parent,
      `the ${target.component} around ${inner.component}`,
    )
    expect(scope.component).toBe(target.component)
    this.ids.set(target.id, scope.id as string)
    await this.props(target)
  }

  /**
   * What the page put in an element that the target does not hold, taken out: a member's first
   * words or a stand-in element it starts with. Words and forms the target holds beside elements,
   * which no control puts there, are written by a stand-in.
   */
  async dropSeeds(target: ScreenElement) {
    const kept = new Set(this.ids.values())
    for (const slot of [...this.slotsOf(target), undefined]) {
      const built = this.built(target.id)
      const seeds = nodeIds(itemsAt(built, slot)).filter((id) => !kept.has(id))
      for (const seed of seeds) await this.remove(seed)
    }
    // Text children the target does not hold, such as a member's name it starts with.
    const want = target.children ?? []
    const wantsWords = want.some((child) => typeof child === 'string')
    let built = this.built(target.id)
    if (!wantsWords) {
      while ((built.children ?? []).some((child) => typeof child === 'string')) {
        await this.clearText(target)
        built = this.built(target.id)
      }
    }
    // Words or value forms beside elements: every list the target holds, as it holds it.
    const id = built.id
    for (const slot of this.slotsOf(target)) {
      const items = itemsAt(target, slot)
      if (!items.some((item) => !isNode(item))) continue
      const mapped = this.mapped(items)
      const ops: Operation[] = []
      if (slot === undefined) {
        ops.push({
          type: 'screen.replace',
          id: this.screenId,
          screen: withChildren(this.screen, id, mapped),
        })
      } else {
        ops.push(this.setProp(id, slot, Array.isArray(target.props?.[slot]) ? mapped : mapped[0]))
      }
      const kinds = items.filter((item) => !isNode(item))
      const gap: GapId = kinds.some((item) => typeof item === 'string')
        ? 'text-beside-elements'
        : kinds.some((item) => isRecord(item) && typeof item['$each'] === 'string')
          ? 'repeat'
          : 'choose'
      this.standIn(gap, `${target.component} ${slot ?? 'children'}`, ops)
    }
  }

  /** A target's list with each node replaced by its built copy, as the screen holds it now. */
  mapped(items: readonly unknown[]): unknown[] {
    const held = placesById(this.screen)
    return items.map((item) => {
      if (!isNode(item)) return item
      const id = found(() => this.ids.get(item.id as string), `copy of ${String(item.id)}`)
      return found(() => held.get(id)?.node, `node ${id}`)
    })
  }

  /** Clears the first text child of a target element's copy, in the inspector's Text field. */
  async clearText(target: ScreenElement) {
    const id = this.ids.get(target.id) as string
    await this.select(id)
    const field = await this.inInspector(
      (inspector) =>
        [...inspector.querySelectorAll<HTMLElement>('textarea')].find(
          (each) => labelOf(each) === 'Text',
        ) ?? null,
      `the Text field of ${target.component}`,
    )
    const before = JSON.stringify(this.built(target.id).children ?? [])
    await this.hands.write(field, '')
    await vi.waitFor(() =>
      expect(JSON.stringify(this.built(target.id).children ?? [])).not.toBe(before),
    )
  }

  /** Removes a built node: Delete in the keys run, the inspector's Remove with the pointer. */
  async remove(id: string) {
    await this.select(id)
    const mark = this.lastStep()
    if (this.hands.run === 'mouse') {
      const button = await this.inInspector(
        (inspector) =>
          [...inspector.querySelectorAll<HTMLElement>('button')].find(
            (each) => accessibleText(each) === 'Remove',
          ) ?? null,
        'Remove',
      )
      await userEvent.click(button)
    } else {
      await userEvent.keyboard('{Delete}')
    }
    await this.nextStep(mark)
    expect(placesById(this.screen).has(id)).toBe(false)
  }

  /* ------------------------------ putting in ------------------------------- */

  /** Puts a new element of `member` at `spot`, from Insert, and returns its id. */
  async insert(member: string, spot: DropSpot, target: ScreenElement): Promise<string> {
    const picked = carryMember(this.slot, member)
    if (!picked.ok) throw new Error(`${member} cannot be picked up: ${picked.reason}`)
    const reading = picked.carry.readings.find((each) => sameSpot(each.spot, spot))
    if (reading?.verdict !== 'lawful') {
      throw new Error(
        `${member} cannot go at ${JSON.stringify(spot)}: ${reading?.reason ?? 'no such place'}`,
      )
    }
    const row = await this.insertRow(member)
    return this.drop(row, member, spot, picked.carry, 'Insert', target.id)
  }

  /** Places the block `block` at `spot`, from the Blocks list, and returns the placement's id. */
  async placeBlock(block: string, spot: DropSpot): Promise<string> {
    const picked = carryBlock(this.slot, block)
    if (!picked.ok) throw new Error(`The block cannot be picked up: ${picked.reason}`)
    const name = this.project.blocks[block]?.name ?? block
    const list = await vi.waitFor(() =>
      found(
        () =>
          [...this.region('Design').querySelectorAll<HTMLElement>('li')].find(
            (each) => each.querySelector('button')?.textContent?.startsWith(name) === true,
          ),
        `the block ${name} in the list`,
      ),
    )
    return this.drop(list, name, spot, picked.carry, 'Place', block)
  }

  /** Insert's row for a member, found by its name. */
  async insertRow(member: string): Promise<HTMLElement> {
    const search = await vi.waitFor(() =>
      found(
        () => this.region('Design').querySelector<HTMLElement>('input[aria-label="Find a member"]'),
        'Insert’s search',
      ),
    )
    if ((search as HTMLInputElement).value !== member) await this.hands.write(search, member)
    return vi.waitFor(() =>
      found(
        () =>
          [...document.querySelectorAll<HTMLElement>('[aria-label="Members found"] li')].find(
            (item) => {
              const button = item.querySelector('button')
              return button !== null && firstLine(button) === member
            },
          ),
        `Insert’s row for ${member}`,
      ),
    )
  }

  /**
   * Puts what a row of Insert or the Blocks list offers at `spot`. With the pointer: a press when
   * the place just after the selection is the spot, else a drag onto the layers. With the keys:
   * Enter on the row picks it up at the place after the selection, and the arrows walk to the spot.
   */
  async drop(
    row: HTMLElement,
    name: string,
    spot: DropSpot,
    carry: Carry,
    verb: 'Insert' | 'Place',
    what: string,
  ): Promise<string> {
    const mark = this.lastStep()
    const button = found(() => row.querySelector<HTMLElement>('button'), `${name}’s button`)
    if (this.hands.run === 'keys') {
      await this.walkTo(button, spot, carry.readings)
    } else {
      await this.pointerDrop(button, spot, carry)
    }
    await this.nextStep(mark)
    expect(this.labels().at(-1)).toMatch(new RegExp(`^${verb} `))
    const selection = this.session.view.getSnapshot().selection
    expect(selection).toHaveLength(1)
    const id = selection[0] as string
    const place = placesById(this.screen).get(id)
    expect(place, `${what} at ${JSON.stringify(spot)}`).toBeDefined()
    return id
  }

  /** Picks up with Enter and walks the places with the arrows to `spot`, then drops with Enter. */
  async walkTo(button: HTMLElement, spot: DropSpot, readings: readonly SpotReading[]) {
    const walk = stops(readings)
    const to = walk.findIndex((reading) => sameSpot(reading.spot, spot))
    if (to === -1) throw new Error(`The walk has no stop at ${JSON.stringify(spot)}.`)
    await tabTo(button)
    await userEvent.keyboard('{Enter}')
    const store = slotDragStore(this.slot)
    const at = await vi.waitFor(() => {
      const carry = found(() => store.carry.get(), 'something picked up')
      const index = walk.findIndex(
        (reading) => carry.spot !== null && sameSpot(reading.spot, carry.spot),
      )
      if (index === -1) throw new Error('The walk is at no stop.')
      return index
    })
    if (to !== at) {
      await userEvent.keyboard((to > at ? '{ArrowDown}' : '{ArrowUp}').repeat(Math.abs(to - at)))
    }
    await vi.waitFor(() => expect(store.carry.get()?.spot).toEqual(spot))
    await userEvent.keyboard('{Enter}')
  }

  /**
   * With the pointer: a press on the row when the first place after the selection is the spot,
   * else a drag onto the row of the layers whose part takes it there.
   */
  async pointerDrop(button: HTMLElement, spot: DropSpot, carry: Carry) {
    const screen = this.screen
    const readings = carry.readings
    const lands = (selection: string[]) => {
      const first = firstSpotAfter(screen, readings, selection)
      return first !== null && sameSpot(first, spot)
    }
    // After the element before it: select that element, and press the member in Insert.
    const before = this.beforeInList(spot)
    if (before !== null && lands([before])) {
      await this.select(before)
      await userEvent.click(button)
      return
    }
    // Else a drag onto the layers; the element it goes in is selected first, so the layers show
    // its places that hold nothing yet.
    let target = this.layerTarget(spot, carry)
    if (target === null) {
      await this.select(spot.parent)
      await settle()
      target = this.layerTarget(spot, carry)
    }
    if (target !== null) {
      await this.dragTo(button, target.row, target.share)
      return
    }
    // Else a press with any element selected whose first place after it is the spot.
    const other = [...placesById(screen).keys()].find((id) => lands([id]))
    if (other !== undefined) {
      await this.select(other)
      await userEvent.click(button)
      return
    }
    throw new Error(`No way with the pointer puts it at ${JSON.stringify(spot)}.`)
  }

  /** The node just before a spot in its list, or `null`. */
  beforeInList(spot: DropSpot): string | null {
    const parent = placesById(this.screen).get(spot.parent)?.node as ScreenElement | undefined
    if (parent === undefined) return null
    const items = itemsAt(parent, spot.slot).slice(0, spot.index)
    return nodeIds(items).at(-1) ?? null
  }

  /** The layers' row, and the share down it, where a drop lands at `spot`; `null` for none. */
  layerTarget(spot: DropSpot, carry: Carry): { row: string; share: number } | null {
    const registry = REGISTRY as unknown as ProjectRegistry
    const model = stageModel(this.screen, new Map(), carry, registry)
    const rows = [...document.querySelectorAll<HTMLElement>('[role="tree"] [data-layer]')]
    for (const row of rows) {
      const id = row.dataset['layer'] as string
      const node = model.places.get(id)?.node
      const holds =
        isPlaceId(id) ||
        (node !== undefined && 'component' in node && holdsContent(node as ScreenElement, registry))
      const branch = row.getAttribute('aria-expanded') === 'true'
      for (const share of [0.1, 0.5, 0.9]) {
        const landed = layerSpotAt(model, id, zoneOf(share, holds, branch)).spot
        if (landed !== null && sameSpot(landed, spot)) return { row: id, share }
      }
    }
    return null
  }

  /** Drags from a row of Insert or the Blocks list to a share down a row of the layers. */
  async dragTo(button: HTMLElement, rowId: string, share: number) {
    const row = await this.row(rowId)
    button.scrollIntoView({ block: 'nearest' })
    row.scrollIntoView({ block: 'nearest' })
    await settle()
    const panel = found(() => row.closest<HTMLElement>('section'), 'the panel of the layers')
    const seen = panel.getBoundingClientRect()
    for (const end of [button, row]) {
      const box = end.getBoundingClientRect()
      if (box.top < seen.top || box.bottom > seen.bottom) {
        throw new Error(`${described(end)} is off screen for the drag.`)
      }
    }
    const from = button.getBoundingClientRect()
    const to = row.getBoundingClientRect()
    const start = { x: 12, y: from.height / 2 }
    const end = { x: to.width / 2, y: to.height * share }
    const distance = Math.hypot(
      to.left + end.x - (from.left + start.x),
      to.top + end.y - (from.top + start.y),
    )
    await userEvent.dragAndDrop(button, row, {
      sourcePosition: start,
      targetPosition: end,
      // A person's pointer moves a little at a time: the first move starts the drag on the row.
      steps: Math.max(2, Math.ceil(distance / 6)),
    } as Parameters<typeof userEvent.dragAndDrop>[2])
  }

  /* ------------------------------ shows in --------------------------------- */

  async showIn() {
    for (const place of places(this.target.root)) {
      const node = place.node as ScreenElement
      if (node.states === undefined || !('component' in node)) continue
      const id = this.ids.get(node.id)
      if (id === undefined) continue
      const want = node.states.map((state) => this.states.get(state) as string)
      const current = () =>
        this.built(node.id).states ?? (this.screen.states ?? []).map((each) => each.id)
      await this.select(id)
      for (const state of this.screen.states ?? []) {
        const on = current().includes(state.id)
        if (on === want.includes(state.id)) continue
        const box = await this.inInspector(
          (inspector) =>
            [...inspector.querySelectorAll<HTMLElement>('[role="checkbox"]')].find(
              (each) => labelOf(each) === state.name || accessibleText(each) === state.name,
            ) ?? null,
          `Shows in “${state.name}”`,
        )
        await this.hands.toggle(box)
        await vi.waitFor(() => expect(current().includes(state.id)).toBe(!on))
      }
    }
  }

  /**
   * The sample data a member that needs data brings, which stays once its prop is bound to the
   * screen's own: inputs the target does not have, and their values in each state.
   */
  dropSamples() {
    const screen = this.screen
    const names = new Set(this.target.inputs.map((input) => input.name))
    const extra = screen.inputs.filter((input) => !names.has(input.name))
    const typesDiffer = JSON.stringify(screen.types) !== JSON.stringify(this.target.types)
    if (extra.length === 0 && !typesDiffer) return
    const ops: Operation[] = [
      { type: 'screen.set', id: this.screenId, field: 'inputs', value: this.target.inputs },
      this.target.types === undefined
        ? { type: 'screen.set', id: this.screenId, field: 'types' }
        : { type: 'screen.set', id: this.screenId, field: 'types', value: this.target.types },
      ...(screen.states ?? []).map((state): Operation => ({
        type: 'state.set',
        screen: this.screenId,
        id: state.id,
        data: Object.fromEntries(Object.entries(state.data).filter(([key]) => names.has(key))),
      })),
    ]
    this.standIn(
      'sample-data-left',
      `Take out the sample data of ${extra.map((input) => input.name).join(', ')}`,
      ops,
    )
  }
}

/* -------------------------------------------------------------------------- */
/* Reading the page                                                           */
/* -------------------------------------------------------------------------- */

/** The label a field's FormField gives it, by `for` or `aria-labelledby`. */
function labelOf(control: HTMLElement): string | null {
  const labelled = control.getAttribute('aria-labelledby')
  if (labelled !== null) return accessibleText(control)
  if (control.id !== '') {
    const label = document.querySelector(`label[for="${CSS.escape(control.id)}"]`)
    if (label !== null) return label.textContent?.trim() ?? null
  }
  return control.getAttribute('aria-label') ?? control.closest('label')?.textContent?.trim() ?? null
}

/** The control matching `selector` whose label is `words`, inside `scope`. */
function labelled(scope: HTMLElement, words: string, selector: string): HTMLElement | null {
  return (
    [...scope.querySelectorAll<HTMLElement>(selector)].find(
      (each) => labelOf(each)?.replace(/\s*\*$/, '') === words,
    ) ?? null
  )
}

/** A row's first line: its title, without the description under it. */
function firstLine(button: HTMLElement): string {
  const title = button.querySelector('[data-list-part="title"]')
  return (title?.textContent ?? button.textContent ?? '').trim()
}

/** A screen with an element's children replaced. */
function withChildren(screen: Screen, id: string, children: unknown[]): Screen {
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk)
    if (!isRecord(value)) return value
    if (isNode(value) && value.id === id) return { ...value, children }
    return Object.fromEntries(Object.entries(value).map(([key, field]) => [key, walk(field)]))
  }
  return { ...screen, root: walk(screen.root) as ScreenElement }
}

/** Whether the table names a gap for a screen and run. */
export function named(gap: GapId, file: string, run: Run): boolean {
  const on: Readonly<Record<string, readonly Run[]>> = KNOWN_GAPS[gap].on
  return on[file]?.includes(run) === true
}

export { placeId }

/**
 * The law over one rebuild: the screen the page built is the starter's, ids aside; every gap the
 * run met is one the table names for this screen and run; and every gap the table names for them
 * was met, so the table never names a gap the page has closed.
 */
export function expectRebuilt(result: Rebuilt, file: string, run: Run) {
  const unnamed = result.met.filter((each) => !named(each.gap, file, run))
  expect.soft(unnamed, 'gaps the table does not name').toEqual([])
  const metGaps = new Set(result.met.map((each) => each.gap))
  const stale = (Object.keys(KNOWN_GAPS) as GapId[]).filter(
    (gap) => named(gap, file, run) && !metGaps.has(gap),
  )
  expect.soft(stale, 'gaps the table names that this run did not meet').toEqual([])
  expect
    .soft(differences(positional(result.target), positional(result.built)), 'differences')
    .toEqual([])
}

/**
 * The law for one starter screen, by its file name and id: rebuilt with the pointer, then with the
 * keys alone, each from a page of its own.
 */
export function rebuildLaw(file: string, id: string) {
  beforeAll(async () => {
    // A tall window, so a drag from Insert and the row it goes to fit on screen together, as on a
    // designer's large display.
    await browser.viewport(1440, 2000)
    installThemes()
  })

  afterEach(closePage)

  describe(`rebuilding the starter’s ${file} screen`, () => {
    for (const run of ['mouse', 'keys'] as const) {
      it(`with the ${run === 'mouse' ? 'pointer' : 'keys alone'}`, async () => {
        const result = await rebuild(file, id, run)
        // What the run met, for the report: each gap once, then each step it stood in for.
        const gaps = [...new Set(result.met.map((each) => each.gap))]
        console.info(`gaps ${file} ${run}: ${gaps.join(' ')}`)
        for (const each of result.met) console.info(`  ${each.gap}: ${each.step}`)
        for (const line of differences(positional(result.target), positional(result.built), 40)) {
          console.info(`differs ${line}`)
        }
        expectRebuilt(result, file, run)
      }, 300_000)
    }
  })
}
