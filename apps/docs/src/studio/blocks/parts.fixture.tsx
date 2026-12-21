import {
  applyAll,
  places,
  readAddress,
  type Operation,
  type Place,
  type Project,
  type ScreenElement,
  type StepDetails,
} from '@polymorph/project'
import { DATA_ATTRS } from '@polymorph/theme'
import { useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'

import { REGISTRY } from '../../registry'
import type { Inspected, InspectorSectionProps } from '../inspector/sections'
import type { StudioSlotProps } from '../shell/slots'
import type { Dispatch } from '../state/context'
import { createViewStore, type StudioView, type ViewStore } from '../state/view-store'
import { smallProject } from '../storage/project.fixture'
import { STUDIO_PAIRING } from '../StudioPage'
import { shownScreen } from './words'

/**
 * A part of Studio drawn alone, wired as Studio's page wires it: a store of one project over the
 * core's `applyAll`, which records each dispatch, and a view store of its own.
 */

export const WELCOME = 'scr_welcome0'
export const SETTINGS = 'scr_settings'

/** A card with a line of text and its one main action. */
export const card = (id: string, text: string, words = 'Ten days in Lisbon.'): ScreenElement => ({
  id,
  component: 'Card',
  props: { label: 'Offer' },
  children: [
    { id: `${id.slice(0, 9)}t`, component: 'Text', children: [words] },
    { id: text, component: 'Button', props: { label: 'Book' } },
  ],
})

/** The project with the operations applied, or the test fails with the faults. */
export function applied(project: Project, ops: readonly Operation[]): Project {
  const result = applyAll(project, ops, { registry: REGISTRY })
  if (!result.ok) throw new Error(JSON.stringify(result.faults, null, 2))
  return result.project
}

/**
 * The small project with a second screen, a card on the welcome screen and a second system: two
 * screens to copy between, an element with its own main action, and a system to clone into.
 */
export function partsProject(): Project {
  const start = smallProject()
  const plain = start.systems['plain']
  return applied(start, [
    {
      type: 'screen.add',
      screen: {
        spec: start.screens[WELCOME]!.spec,
        id: SETTINGS,
        name: 'SettingsView',
        purpose: 'Where a person changes how the product works for them.',
        inputs: [],
        root: {
          id: 'n_setroot0',
          component: 'Stack',
          children: [{ id: 'n_settitle', component: 'Heading', children: ['Settings'] }],
        },
      },
    },
    {
      type: 'element.insert',
      screen: WELCOME,
      parent: 'n_stack000',
      index: 2,
      node: card('n_offer000', 'n_book0000'),
    },
    { type: 'system.add', system: { ...plain!, name: 'calm', register: 'A calmer system.' } },
  ])
}

/**
 * What the inspector shows for the view, as the page reads it: the screen on show and each
 * selected node with its place. An element inside a placed block has its place in the block.
 */
export function inspectedOf(project: Project, view: StudioView): Inspected | null {
  const screen = shownScreen(project, view)
  if (screen === null) return null
  const found: [string, Place][] = view.selection.flatMap((id): [string, Place][] => {
    const address = readAddress(project, screen.id, id)
    const tree = Array.isArray(address) ? screen.root : project.blocks[address.block]?.root
    const element = Array.isArray(address) ? id : address.element
    const place = tree === undefined ? undefined : places(tree).find((at) => at.node.id === element)
    return place === undefined ? [] : [[id, place]]
  })
  return { screen, ids: found.map(([id]) => id), places: found.map(([, place]) => place) }
}

/** An inspector section drawn as the inspector draws it, for what the view selects. */
export function inspecting(Section: (props: InspectorSectionProps) => ReactNode) {
  return function Inspecting(props: StudioSlotProps) {
    const selection = inspectedOf(props.project, props.view)
    return selection === null ? null : <Section {...props} selection={selection} />
  }
}

export interface Sent {
  ops: Operation[]
  details: StepDetails
}

export interface Drawn {
  sent: Sent[]
  views: ViewStore
  /** The project as the store holds it now. */
  project: () => Project
  /** The store's dispatch, as a part is handed it. */
  dispatch: Dispatch
  host: HTMLElement
}

let root: Root | null = null
let host: HTMLElement | null = null

/** Takes the part off the page. */
export function clear(): void {
  root?.unmount()
  host?.remove()
  root = null
  host = null
}

/** Draws a part with the props each part of Studio is handed, over a store of `initial`. */
export function drawPart(
  part: (props: StudioSlotProps) => ReactNode,
  initial: Project,
  view: Partial<StudioView> = {},
): Drawn {
  const sent: Sent[] = []
  const views = createViewStore(view)
  const held: { project: Project; dispatch: Dispatch } = {
    project: initial,
    dispatch: () => ({ ok: false, faults: [] }),
  }

  function Store() {
    const [project, setProject] = useState(initial)
    const latest = useRef(initial)
    const shown = useSyncExternalStore(views.subscribe, views.getSnapshot)
    const dispatch: Dispatch = (ops, details) => {
      sent.push({ ops: [...ops], details })
      const result = applyAll(latest.current, ops, { registry: REGISTRY })
      if (!result.ok) return { ok: false, faults: result.faults }
      latest.current = result.project
      held.project = result.project
      setProject(result.project)
      return { ok: true }
    }
    held.dispatch = dispatch
    return part({
      project,
      writable: true,
      dispatch,
      view: shown,
      setView: views.set,
      registry: REGISTRY,
    })
  }

  host = document.createElement('main')
  host.setAttribute(DATA_ATTRS.system, STUDIO_PAIRING.system)
  host.setAttribute(DATA_ATTRS.palette, STUDIO_PAIRING.palette)
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(<Store />)
  })
  return {
    sent,
    views,
    project: () => held.project,
    dispatch: (ops, details) => {
      let result: ReturnType<Dispatch> = { ok: false, faults: [] }
      flushSync(() => {
        result = held.dispatch(ops, details)
      })
      return result
    },
    host,
  }
}
