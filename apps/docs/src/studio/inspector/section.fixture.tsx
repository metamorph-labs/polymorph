import {
  applyAll,
  places,
  type Operation,
  type Project,
  type Screen,
  type StepDetails,
} from '@polymorph/project'
import { DATA_ATTRS } from '@polymorph/theme'
import { useRef, useState, type ComponentType } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'

import { REGISTRY } from '../../registry'
import type { Dispatch } from '../state/context'
import { START, type StudioView } from '../state/view-store'
import { STUDIO_PAIRING } from '../StudioPage'
import type { Inspected, InspectorSectionProps } from './sections'

/**
 * What the inspector sections' tests share: a section drawn by itself, wired to a small store over
 * the core's `applyAll` and a view of its own, as the page wires it to the project and view
 * stores. Each dispatch is recorded, and the project and view as they are now are read from
 * `Drawn`.
 */

export interface Sent {
  ops: Operation[]
  details: StepDetails
}

export interface Drawn {
  host: HTMLElement
  sent: Sent[]
  project: () => Project
  view: () => StudioView
  unmount: () => void
}

/**
 * What the inspector inspects when `ids` are selected on a screen: the screen itself when there
 * are none. Read from the project as it is when the section draws, as the inspector reads it.
 */
export function inspect(project: Project, screen: string, ids: readonly string[] = []): Inspected {
  const held = project.screens[screen] as Screen
  const found = places(held.root)
  const placed = ids.flatMap((id) => found.filter((place) => place.node.id === id))
  return { screen: held, ids: placed.map((place) => place.node.id as string), places: placed }
}

/** Draws a section over `initial`, inspecting `ids` of `screen`. */
export function drawSection(
  Section: ComponentType<InspectorSectionProps>,
  initial: Project,
  screen: string,
  ids: readonly string[] = [],
  view: Partial<StudioView> = {},
): Drawn {
  const sent: Sent[] = []
  const held = { project: initial, view: { ...START, screen, ...view } }

  function Store() {
    const [project, setProject] = useState(initial)
    const [shown, setShown] = useState<StudioView>(held.view)
    const latest = useRef(initial)
    const dispatch: Dispatch = (ops, details) => {
      sent.push({ ops: [...ops], details })
      const result = applyAll(latest.current, ops, { registry: REGISTRY })
      if (!result.ok) return { ok: false, faults: result.faults }
      latest.current = result.project
      held.project = result.project
      setProject(result.project)
      return { ok: true }
    }
    return (
      <Section
        project={project}
        writable
        dispatch={dispatch}
        view={shown}
        setView={(change) =>
          setShown((before) => {
            held.view = { ...before, ...change }
            return held.view
          })
        }
        registry={REGISTRY}
        selection={inspect(project, screen, ids)}
      />
    )
  }

  const host = document.createElement('main')
  host.setAttribute(DATA_ATTRS.system, STUDIO_PAIRING.system)
  host.setAttribute(DATA_ATTRS.palette, STUDIO_PAIRING.palette)
  document.body.append(host)
  const root: Root = createRoot(host)
  flushSync(() => root.render(<Store />))
  return {
    host,
    sent,
    project: () => held.project,
    view: () => held.view,
    unmount: () => {
      root.unmount()
      host.remove()
    },
  }
}
