import {
  applyAll,
  newElementWithData,
  type Project,
  type Screen,
  type ScreenElement,
} from '@polymorph/project'
import { memberNames, VOCABULARY } from '@polymorph/screen/vocabulary'
import { createScreen } from '@polymorph/screen/walk'
import { checkSpec, emitCheckedScreen, type ScreenSpec } from '@polymorph/spec'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { drawnData, expandScreen } from '../../screen/expand'
import { smallProject } from '../storage/project.fixture'
import { WITH_CONTENT, withFirstContent } from './first-content'

/**
 * Every component that starts with content of its own, put on one screen as Add puts it there: the
 * project accepts it, Studio's frame draws it with no fault, and it emits with no red-rule
 * violation.
 */

const SCREEN = 'scr_first000'

function everyFirst(): { project: Project; made: Map<string, ScreenElement> } {
  const bare: Screen = {
    spec: 'polymorph-screen/1',
    id: SCREEN,
    name: 'FirstView',
    purpose: 'Every component that starts with content of its own.',
    inputs: [],
    root: { id: 'n_first000', component: 'Stack', props: { gap: 4 }, children: [] },
  }
  const apply = (project: Project, ops: Parameters<typeof applyAll>[1]) => {
    const result = applyAll(project, ops, { registry: REGISTRY })
    if (!result.ok) throw new Error(JSON.stringify(result.faults))
    return result.project
  }
  let project = apply(smallProject(), [{ type: 'screen.add', screen: bare }])
  const made = new Map<string, ScreenElement>()
  for (const member of WITH_CONTENT) {
    const element = newElementWithData(project, SCREEN, member, REGISTRY)
    if (!element.ok) throw new Error(`${member}: ${JSON.stringify(element.faults)}`)
    const node = withFirstContent(element.element)
    project = apply(project, [
      ...element.ops,
      { type: 'element.insert', screen: SCREEN, parent: 'n_first000', index: made.size, node },
    ])
    made.set(member, node)
  }
  return { project, made }
}

const { project, made } = everyFirst()
const screen = project.screens[SCREEN] as Screen

describe('what a component starts with', () => {
  it('is something to see: words, elements or a value', () => {
    for (const [member, element] of made) {
      const says = Object.keys(element.props ?? {}).length + (element.children ?? []).length
      expect(says, member).toBeGreaterThan(0)
    }
  })

  it('draws in Studio’s frame with no fault', () => {
    const spec = screen as unknown as Record<string, unknown>
    const state = screen.states?.[0]?.id
    const drawn = createScreen({
      document: expandScreen(spec, state === undefined ? {} : drawnData(spec, state)),
      vocabulary: VOCABULARY,
      members: memberNames(VOCABULARY),
      fill: 'sample',
      ...(state === undefined ? {} : { state }),
    })
    expect(drawn.faults).toEqual([])
  })

  it('validates and emits with no violation', { timeout: 60_000 }, async () => {
    const spec = screen as unknown as ScreenSpec
    expect((await checkSpec(REGISTRY, spec, { framework: 'react' })).faults).toEqual([])
    const emitted = await emitCheckedScreen(spec, { framework: 'react', registry: REGISTRY })
    expect(emitted.fatal).toBeNull()
    expect(emitted.violations).toEqual([])
  })

  it('says a component’s name in words where it starts with its name', () => {
    const element = {
      id: 'n_first001',
      component: 'AppShell.NavItem',
      props: { label: 'AppShell.NavItem' },
    }
    expect(withFirstContent(element as ScreenElement).props?.['label']).toBe('Nav item')
  })
})
