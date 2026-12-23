import {
  applyAll,
  dataUses,
  formAround,
  isNode,
  places,
  readDataKind,
  removeScreen,
  sameSpot,
  toFiles,
  type DropSpot,
  type DataPart,
  type Json,
  type Operation,
  type Project,
  type ProjectRegistry,
  type Screen,
  type ScreenElement,
  type ScreenValue,
  type SpotReading,
} from '@polymorph/project'
import { KEY_ACTS_BEFORE_COMMIT, TAB_PASSES_BUTTONS } from '@polymorph/conformance/engines'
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
import { WITH_CONTENT } from '../insert/first-content'
import { dataProps, fromWritten } from '../inspector/data/sources'
import {
  actionWords,
  eventWords,
  inputWords,
  memberTypeWords,
  pathWords,
  PLAIN_WORDS,
} from '../inspector/data/words'
import { specDefaults } from '../inspector/defaults'
import { memberFields, memberOf, valueWords, type PropField } from '../inspector/fields'
import { isPlaceId, placeId, placesById, propWords } from '../screen/layers'
import { capitalised } from '../oneoff/words'
import { memberWords, screenTitle } from '../screen/names'
import type { StudioSlotProps } from '../shell/slots'
import type { Session } from '../state/session'
import { cleanUp, testSession } from '../state/session.fixture'
import { loadStarter as starterFiles } from '../state/starter'
import { loadStarter } from '../starter/starter'
import { StudioPage } from '../StudioPage'
import { differences, positional } from './compare'
import { KNOWN_GAPS, type GapId, type Run } from './known-gaps'
import {
  accessibleText,
  cellValue,
  firstLine,
  found,
  Hands,
  hasEditor,
  labelled,
  labelOf,
  modal,
  settle,
  tabTo,
} from './hands'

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
export async function openWithout(id: string): Promise<{ session: Session; target: Screen }> {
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

type EachForm = { $each: string; as: string; element: ScreenElement }
type WhenForm = { $when: string; cases: Record<string, ScreenElement> }
const isEach = (value: unknown): value is EachForm =>
  isRecord(value) && typeof value['$each'] === 'string'
const isWhen = (value: unknown): value is WhenForm =>
  isRecord(value) && typeof value['$when'] === 'string'

/** A value that decides, as the inspector says it. */
const deciding = (value: string) =>
  value === 'true' ? 'Yes' : value === 'false' ? 'No' : screenTitle(value)

/** The gap a prop that holds a group of fields stands for: with elements in it, or data alone. */
function formGap(value: unknown): GapId {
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
    await this.data()
    await this.addStates()
    await this.tree()
    await this.showIn()
    await this.dropSamples()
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

  /** The inspector, once an open list of choices has let go of the page around it. */
  async inspector(): Promise<HTMLElement> {
    return this.inInspector((inspector) => inspector, 'the inspector')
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
    // Studio opens on the canvas, and a designer builds a screen in the Screen area: with the
    // pointer by the bar's Screen, with the keys by opening a frame of the canvas. The page's
    // first draw waits for the parts it loads on demand.
    const area = await vi.waitFor(
      () =>
        browser
          .getByRole('radiogroup', { name: 'What Studio shows' })
          .getByRole('radio', { name: 'Screen', exact: true })
          .element() as HTMLElement,
      { timeout: 15_000 },
    )
    if (this.hands.run === 'mouse') {
      await this.hands.press(area)
    } else {
      const canvas = browser.getByRole('application', { name: 'Canvas' }).element() as HTMLElement
      await this.hands.reach(canvas)
      await userEvent.keyboard('{ArrowRight}')
      await vi.waitFor(() =>
        expect(this.session.view.getSnapshot().canvasSelection).toHaveLength(1),
      )
      await userEvent.keyboard('{Enter}')
    }
    await vi.waitFor(() => expect(this.session.view.getSnapshot().area).toBe('screens'))
    const button = await vi.waitFor(
      () =>
        browser.getByRole('button', { name: 'New screen', exact: true }).element() as HTMLElement,
      { timeout: 15_000 },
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

  /** A button of the inspector, by its name. */
  async button(name: string): Promise<HTMLElement> {
    return this.inInspector(
      (inspector) =>
        [...inspector.querySelectorAll<HTMLElement>('button')].find(
          (each) => accessibleText(each) === name,
        ) ?? null,
      name,
    )
  }

  /**
   * The screen's data and actions, each added in the Data and actions section. A type the dialog
   * has no kind for is written by a stand-in.
   */
  async data() {
    for (const input of this.target.inputs) {
      const kind = readDataKind(input.type, REGISTRY.dataTypes)
      if (kind === null) {
        this.standIn('screen-data', `Give the screen “${input.name}”: ${input.type}`, [
          {
            type: 'screen.set',
            id: this.screenId,
            field: 'inputs',
            value: [...this.screen.inputs, input],
          },
          ...(this.target.types === undefined
            ? []
            : [
                {
                  type: 'screen.set' as const,
                  id: this.screenId,
                  field: 'types' as const,
                  value: this.target.types,
                },
              ]),
        ])
        continue
      }
      await this.selectScreen()
      const action = kind.kind === 'action'
      await this.hands.press(await this.button(action ? 'Add an action' : 'Add data'))
      const dialog = await vi.waitFor(() => found(modal, 'the data dialog'))
      await this.hands.write(
        found(() => labelled(dialog, 'Name', 'input'), 'the name'),
        inputWords(input),
      )
      if (kind.kind !== 'action' && kind.kind !== 'words') {
        const words =
          kind.kind === 'list'
            ? 'List with fields'
            : kind.kind === 'group'
              ? 'Group of fields'
              : kind.kind === 'member'
                ? memberTypeWords(kind.type, kind.list)
                : PLAIN_WORDS[kind.kind]
        await this.hands.choose(
          found(() => labelled(dialog, 'Kind', '[role="combobox"]'), 'the kind'),
          words,
        )
      }
      if (kind.kind === 'one-of') {
        await this.hands.write(
          await vi.waitFor(() => found(() => labelled(dialog, 'Choices', 'input'), 'the choices')),
          (kind.options ?? []).join(', '),
        )
      }
      if ('empty' in kind && kind.empty === true) {
        await this.hands.toggle(
          found(
            () =>
              [...dialog.querySelectorAll<HTMLElement>('[role="checkbox"]')].find(
                (each) => labelOf(each) === 'It can be empty',
              ),
            'It can be empty',
          ),
        )
      }
      if (kind.kind === 'list' || kind.kind === 'group') await this.parts(dialog, kind.fields)
      if (kind.kind === 'action') await this.parts(dialog, kind.tells)
      const add = [...dialog.querySelectorAll<HTMLElement>('button')].find(
        (each) => accessibleText(each) === 'Add',
      )
      await this.hands.press(found(() => add, 'the dialog’s Add'))
      await vi.waitFor(() => expect(this.screen.inputs.at(-1)).toEqual(input))
      await vi.waitFor(() => expect(modal()).toBeNull())
    }
  }

  /** The fields of a list or a group, or what an action is told, in the data dialog. */
  async parts(dialog: HTMLElement, parts: readonly DataPart[]) {
    for (const [index, part] of parts.entries()) {
      const at = `field ${String(index + 1)}`
      const named = () => dialog.querySelector<HTMLElement>(`input[aria-label="Name of ${at}"]`)
      if (named() === null) {
        const add = [...dialog.querySelectorAll<HTMLElement>('button')].find(
          (each) => accessibleText(each) === 'Add a field',
        )
        await this.hands.press(found(() => add, 'Add a field'))
      }
      await this.hands.write(
        await vi.waitFor(() => found(named, `the name of ${at}`)),
        screenTitle(part.name),
      )
      if (part.kind === 'words') continue
      await this.hands.choose(
        found(
          () => dialog.querySelector<HTMLElement>(`[role="combobox"][aria-label="Kind of ${at}"]`),
          `the kind of ${at}`,
        ),
        PLAIN_WORDS[part.kind],
      )
      if (part.kind !== 'one-of') continue
      await this.hands.write(
        await vi.waitFor(() =>
          found(
            () => dialog.querySelector<HTMLElement>(`input[aria-label^="Choices of ${at}"]`),
            `the choices of ${at}`,
          ),
        ),
        (part.options ?? []).join(', '),
      )
    }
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
    if (want === null || want === '') {
      const empty = [...scope.querySelectorAll<HTMLElement>('button')].find(
        (each) => accessibleText(each) === `Leave ${label} empty`,
      )
      if (empty === undefined) return 'data-nothing'
      await this.hands.press(empty)
      await vi.waitFor(() => expect(read()).toBe(want))
      return null
    }
    const plain = scope.querySelector<HTMLElement>(
      `input[aria-label="${CSS.escape(label)}"], [role="switch"][aria-label="${CSS.escape(label)}"], [role="combobox"][aria-label="${CSS.escape(label)}"]`,
    )
    if (plain !== null) {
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
    // A designer who builds a table of their own clears the rows it starts with first.
    if (WITH_CONTENT.includes(target.component)) {
      for (const seed of nodeIds(this.built(target.id).children ?? [])) await this.remove(seed)
    }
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
    const item = (each: unknown) => isNode(each) || isEach(each) || isWhen(each)
    return item(value) || (Array.isArray(value) && value.some(item))
  }

  /** The props of a target element, set on its copy through the inspector. */
  async props(target: ScreenElement) {
    const id = this.ids.get(target.id) as string
    const member = memberOf(REGISTRY as unknown as ProjectRegistry, target.component)
    const offered =
      member === undefined ? { fields: [], places: [], events: [] } : memberFields(member)
    const { fields } = offered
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
        const why = await this.bind(id, target.component, name, value.$)
        if (why !== null) {
          this.standIn('bind', `${step}: bind to ${value.$} (${why})`, [
            this.setProp(id, name, value),
          ])
        }
        await vi.waitFor(() => expect(current()).toEqual(value), { timeout: 4000 })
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
      if (typeof value === 'string' && offered.places.some((each) => each.name === name)) {
        await this.words(id, name, value)
        await vi.waitFor(() => expect(current()).toEqual(value), { timeout: 4000 })
        continue
      }
      const field = fields.find((each) => each.name === name)
      if (
        field === undefined ||
        !(typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
      ) {
        this.standIn('no-control', `${step}: ${JSON.stringify(value)}`, [
          this.setProp(id, name, value),
        ])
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
   * Shows the screen's data in a prop, or runs one of its actions from it, with the control the
   * inspector gives the prop. Returns `null` once chosen, or why not.
   */
  async bind(id: string, component: string, name: string, path: string): Promise<string | null> {
    await this.select(id)
    const held = () =>
      (placesById(this.screen).get(id)?.node as ScreenElement | undefined)?.props?.[name]
    const words = propWords(name)
    const member = memberOf(REGISTRY as unknown as ProjectRegistry, component)
    if (member === undefined) return 'no such member'
    const { fields, places: slots, events } = memberFields(member)
    const event = events.find((each) => each.name === name)
    const field = fields.find((each) => each.name === name)
    const data = dataProps(component, REGISTRY as unknown as ProjectRegistry)
    const select = async (label: string, option: string) => {
      const trigger = await this.inInspector(
        (inspector) => labelled(inspector, label, '[role="combobox"]'),
        `the choice ${label}`,
      )
      await this.hands.choose(trigger, option)
      return null
    }
    if (event !== undefined) {
      const inspector = await this.inspector()
      if (labelled(inspector, eventWords(name), '[role="combobox"]') === null) await this.openMore()
      return select(eventWords(name), actionWords(path))
    }
    if (field !== undefined) {
      if (field.group === 'behaviour' || field.group === 'accessibility') await this.openMore()
      if (isBinding(held())) return select(words, pathWords(path))
      await this.hands.menu(await this.button(`Show data in ${words}`), pathWords(path))
      return null
    }
    if (data.some((each) => each.name === name)) {
      const inspector = await this.inspector()
      if (labelled(inspector, `${words} from`, '[role="combobox"]') === null) {
        await this.hands.press(await this.button('More data'))
      }
      return select(`${words} from`, pathWords(path))
    }
    if (slots.some((each) => each.name === name)) {
      if (isBinding(held())) return select(words, pathWords(path))
      if (typeof held() === 'string') {
        await this.hands.menu(await this.button(`Show data in ${words}`), pathWords(path))
        return null
      }
      await this.hands.menu(
        await this.button('Put words or data in a place'),
        words,
        pathWords(path),
      )
      return null
    }
    return 'no control'
  }

  /** Words in a place that takes elements too. */
  async words(id: string, name: string, value: string) {
    await this.select(id)
    const label = propWords(name)
    const inspector = await this.inspector()
    const field = () => labelled(inspector, label, 'input')
    if (field() === null) {
      await this.hands.menu(await this.button('Put words or data in a place'), label, 'Words')
    }
    await this.hands.write(await vi.waitFor(() => found(field, `the words of ${label}`)), value)
  }

  /**
   * Data an element holds itself, such as a chart's series, typed in the Data section's editor for
   * the prop. An element that shows the screen's data, as a new one shows its sample, is
   * given its own first. Returns `null` once typed, or why not.
   */
  async propData(id: string, name: string, want: Json): Promise<string | null> {
    const held = (placesById(this.screen).get(id)?.node as ScreenElement).props?.[name]
    await this.select(id)
    // A new element's data is the screen's sample; the element is given data of its own first.
    if (isBinding(held) || held === undefined) {
      const from = `${propWords(name)} from`
      if (labelled(await this.inspector(), from, '[role="combobox"]') === null) {
        const more = [...(await this.inspector()).querySelectorAll<HTMLElement>('button')].find(
          (each) => accessibleText(each) === 'More data',
        )
        if (more === undefined) return 'no place for it'
        await this.hands.press(more)
      }
      await this.hands.choose(
        await this.inInspector(
          (inspector) => labelled(inspector, from, '[role="combobox"]'),
          `the choice ${from}`,
        ),
        'This element’s own',
      )
      await vi.waitFor(() =>
        expect(
          fromWritten((placesById(this.screen).get(id)?.node as ScreenElement).props?.[name]),
        ).toBeDefined(),
      )
    }
    const scope = await this.inspector()
    const label = screenTitle(name)
    if (!hasEditor(scope, label)) return 'not listed until the element holds one'
    const read = () =>
      fromWritten((placesById(this.screen).get(id)?.node as ScreenElement).props?.[name])
    const stopped = await this.enterValue(scope, label, want, read)
    if (stopped !== null) return stopped
    return same(read(), want) ? null : 'differs'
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
    const [only, ...others] = target.children ?? []
    if (others.length === 0 && isBinding(only)) {
      const id = this.ids.get(target.id) as string
      const held = () => this.built(target.id).children ?? []
      if (JSON.stringify(held()) === JSON.stringify([only])) return
      await this.select(id)
      await this.hands.menu(await this.button('Show data in Text'), pathWords(only.$))
      await vi.waitFor(() => expect(held()).toEqual([only]))
      return
    }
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
      if (isEach(item)) {
        await this.repeated(item, spot)
        continue
      }
      if (isWhen(item)) {
        await this.chosen(item, spot)
        continue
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

  /** An element drawn for each item of a list: put in, repeated, then given what each item holds. */
  async repeated(form: EachForm, spot: DropSpot) {
    const id = await this.insert(form.element.component, spot, form.element)
    this.ids.set(form.element.id, id)
    await this.select(id)
    const list = await this.inInspector(
      (inspector) => labelled(inspector, 'Repeat for each', '[role="combobox"]'),
      'Repeat for each',
    )
    await this.hands.choose(list, `Item of ${pathWords(form.$each)}`)
    const around = await vi.waitFor(() => {
      const now = formAround(this.screen.root, id)
      if (now?.kind !== 'repeat') throw new Error('It is not repeated yet.')
      return now
    })
    if (around.form.as !== form.as) {
      const name = await this.inInspector(
        (inspector) => labelled(inspector, 'Each item is called', 'input'),
        'Each item is called',
      )
      await this.hands.write(name, screenTitle(form.as))
      // The name is saved when the field is left.
      await userEvent.keyboard('{Tab}')
    }
    await this.build(form.element)
  }

  /**
   * An element for one value and others for the rest: each is put in beside the last, the first is
   * shown for its value, then each value that shows nothing takes the element beside it.
   */
  async chosen(form: WhenForm, spot: DropSpot) {
    const cases = Object.entries(form.cases)
    const [[value, first], ...rest] = cases as [
      [string, ScreenElement],
      ...[string, ScreenElement][],
    ]
    const id = await this.insert(first.component, spot, first)
    this.ids.set(first.id, id)
    await this.build(first)
    await this.select(id)
    const when = await this.inInspector(
      (inspector) => labelled(inspector, 'Show when', '[role="combobox"]'),
      'Show when',
    )
    await this.hands.choose(when, `${pathWords(form.$when)} is ${deciding(value).toLowerCase()}`)
    await vi.waitFor(() => expect(formAround(this.screen.root, id)?.kind).toBe('choose'))
    for (const [literal, element] of rest) {
      const next = await this.insert(element.component, { ...spot, index: spot.index + 1 }, element)
      this.ids.set(element.id, next)
      await this.build(element)
      await this.select(id)
      const label = deciding(literal)
      const menu = await this.button(`Actions for ${label}`)
      await this.hands.menu(menu, /^Show the .* beside it/)
      await vi.waitFor(() => expect(formAround(this.screen.root, next)?.kind).toBe('choose'))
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
      const plain = (item: unknown) => !isNode(item) && !isEach(item) && !isWhen(item)
      if (!items.some(plain)) continue
      const mapped = this.mapped(items)
      // The screen's data shown as the element's words was put in with the Text field's link.
      if (same(itemsAt(this.built(target.id), slot), mapped)) continue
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
      this.standIn('text-beside-elements', `${target.component} ${slot ?? 'children'}`, ops)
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
        () =>
          this.region('Design').querySelector<HTMLElement>(
            'input[aria-label="Find something to add"]',
          ),
        'Insert’s search',
      ),
    )
    if ((search as HTMLInputElement).value !== member) await this.hands.write(search, member)
    return vi.waitFor(() =>
      found(
        () =>
          [...document.querySelectorAll<HTMLElement>('[aria-label="Found"] li')].find((item) => {
            const button = item.querySelector('button')
            return button !== null && firstLine(button) === memberWords(member)
          }),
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
        await this.heldDrag(button, row, share)
        return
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

  /**
   * A drag to a row too far away to be on screen with the row it starts from: held at the panel's
   * edge until the list has scrolled the row into view, then let go on it.
   */
  async heldDrag(button: HTMLElement, row: HTMLElement, share: number) {
    button.scrollIntoView({ block: 'nearest' })
    await settle()
    const scroller = found(() => {
      let each: HTMLElement | null = row
      while (each !== null && getComputedStyle(each).overflowY !== 'auto') each = each.parentElement
      return each
    }, 'the box the layers scroll in')
    const seen = scroller.getBoundingClientRect()
    const from = button.getBoundingClientRect()
    const x = from.left + 12
    const point = (type: string, y: number, buttons = 1) =>
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: 7,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        buttons,
        clientX: x,
        clientY: y,
      })
    button.dispatchEvent(point('pointerdown', from.top + from.height / 2))
    button.dispatchEvent(point('pointermove', from.top + from.height / 2 + 10))
    const middle = seen.top + seen.height / 2
    const below = row.getBoundingClientRect().top > middle
    window.dispatchEvent(point('pointermove', below ? seen.bottom - 6 : seen.top + 6))
    // Clear of the edges by more than the part that scrolls, or at the end of the list.
    await vi.waitFor(
      () => {
        const box = row.getBoundingClientRect()
        const end = below
          ? scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1
          : scroller.scrollTop <= 0
        const clear = below ? box.bottom < seen.bottom - 60 : box.top > seen.top + 60
        expect(clear || end).toBe(true)
      },
      { timeout: 10_000, interval: 16 },
    )
    const box = row.getBoundingClientRect()
    const y = box.top + box.height * share
    window.dispatchEvent(point('pointermove', y))
    await settle()
    window.dispatchEvent(point('pointerup', y, 0))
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
  async dropSamples() {
    const screen = this.screen
    const names = new Set(this.target.inputs.map((input) => input.name))
    const extra = screen.inputs.filter((input) => !names.has(input.name))
    if (extra.length === 0) return
    const uses = dataUses(this.project, screen)
    const unused = screen.inputs.filter((input) => !uses.has(input.name))
    await this.selectScreen()
    // At once when nothing the screen keeps is unused, else each from its own menu.
    if (extra.length > 1 && unused.length === extra.length) {
      await this.hands.press(await this.button(`Take out ${String(unused.length)} not used`))
    } else {
      for (const input of extra) {
        const list = await this.button(`Data (${String(this.dataCount())})`)
        if (list.getAttribute('aria-expanded') !== 'true') await this.hands.press(list)
        await this.hands.menu(await this.button(`Actions for ${inputWords(input)}`), 'Take out')
        await vi.waitFor(() =>
          expect(this.screen.inputs.some((each) => each.name === input.name)).toBe(false),
        )
      }
    }
    await vi.waitFor(() => expect(this.screen.inputs).toHaveLength(this.target.inputs.length))
  }

  /** How many pieces of data, not actions, the built screen has. */
  dataCount() {
    return this.screen.inputs.filter(
      (input) =>
        readDataKind(input.type, REGISTRY.dataTypes)?.kind !== 'action' &&
        !input.type.includes('=>'),
    ).length
  }
}

/* -------------------------------------------------------------------------- */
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
      // The keys run reaches buttons with Tab, which WebKit's Tab passes over, and leaves the
      // inspector's segmented controls with Shift+Tab, which Playwright's Firefox acts on too soon.
      it.skipIf(run === 'keys' && (TAB_PASSES_BUTTONS || KEY_ACTS_BEFORE_COMMIT))(
        `with the ${run === 'mouse' ? 'pointer' : 'keys alone'}`,
        async () => {
          const result = await rebuild(file, id, run)
          // What the run met, for the report: each gap once, then each step it stood in for.
          const gaps = [...new Set(result.met.map((each) => each.gap))]
          console.info(`gaps ${file} ${run}: ${gaps.join(' ')}`)
          for (const each of result.met) console.info(`  ${each.gap}: ${each.step}`)
          for (const line of differences(positional(result.target), positional(result.built), 40)) {
            console.info(`differs ${line}`)
          }
          expectRebuilt(result, file, run)
        },
        300_000,
      )
    }
  })
}
