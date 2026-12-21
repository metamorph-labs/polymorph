import {
  applyAll,
  newElement,
  newElementWithData,
  type Project,
  type Screen,
} from '@polymorph/project'
import { memberNames, VOCABULARY } from '@polymorph/screen/vocabulary'
import { createScreen } from '@polymorph/screen/walk'
import { checkSpec, emitCheckedScreen, type ScreenSpec } from '@polymorph/spec'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../../registry'
import { drawnData, expandScreen } from '../../../screen/expand'
import { loadStarter } from '../../starter/starter'

/**
 * Every member a plain new element cannot be made of, put on one screen with the sample data it
 * starts with (`newElementWithData`): the project accepts the screen, Studio's frame draws it in
 * its state with no fault, and it emits for every web framework with no red-rule violation. So
 * Insert can offer every member, and what it inserts is a screen a developer can take. This file
 * does not compile the emitted code.
 */

const SCREEN = 'scr_samples0'

async function everyMember(): Promise<{ project: Project; members: string[] }> {
  const bare: Screen = {
    spec: 'polymorph-screen/1',
    id: SCREEN,
    name: 'SamplesView',
    purpose: 'Every member that starts with sample data.',
    inputs: [],
    root: { id: 'n_samples0', component: 'Stack', props: { gap: 4 }, children: [] },
  }
  let count = 0
  const make = (kind: string) =>
    `${kind === 'state' ? 'st' : 'n'}_s${String((count += 1)).padStart(7, '0')}`
  const added = applyAll(await loadStarter(), [{ type: 'screen.add', screen: bare }], {
    registry: REGISTRY,
  })
  if (!added.ok) throw new Error(JSON.stringify(added.faults))
  let project = added.project
  const members: string[] = []
  for (const member of REGISTRY.components) {
    if (newElement(member.name, REGISTRY).ok) continue
    const made = newElementWithData(project, SCREEN, member.name, REGISTRY, {
      newId: make as never,
    })
    if (!made.ok) throw new Error(`${member.name}: ${JSON.stringify(made.faults)}`)
    const result = applyAll(
      project,
      [
        ...made.ops,
        {
          type: 'element.insert',
          screen: SCREEN,
          parent: 'n_samples0',
          index: members.length,
          node: made.element,
        },
      ],
      { registry: REGISTRY },
    )
    if (!result.ok) throw new Error(`${member.name}: ${JSON.stringify(result.faults)}`)
    project = result.project
    members.push(member.name)
  }
  return { project, members }
}

const { project, members } = await everyMember()

describe('every member that starts with sample data', () => {
  const screen = project.screens[SCREEN] as Screen

  it('is on the screen, in one state that holds the data', () => {
    expect(members.length).toBeGreaterThan(60)
    expect(screen.states?.map((state) => state.name)).toEqual(['Default'])
  })

  it('draws in Studio’s frame with no fault', () => {
    const state = screen.states?.[0]?.id as string
    const data = drawnData(screen as unknown as Record<string, unknown>, state)
    const drawn = createScreen({
      document: expandScreen(screen as unknown as Record<string, unknown>, data),
      vocabulary: VOCABULARY,
      members: memberNames(VOCABULARY),
      fill: 'sample',
      state,
    })
    expect(drawn.faults).toEqual([])
  })

  it(
    'validates and emits for every web framework with no violation',
    { timeout: 120_000 },
    async () => {
      const spec = screen as unknown as ScreenSpec
      const checked = await checkSpec(REGISTRY, spec, { framework: 'react' })
      expect(checked.faults).toEqual([])
      for (const framework of ['react', 'vue', 'svelte', 'solid', 'angular'] as const) {
        const emitted = await emitCheckedScreen(spec, { framework, registry: REGISTRY })
        expect(emitted.fatal, framework).toBeNull()
        expect(emitted.violations, framework).toEqual([])
        expect(emitted.code, framework).toContain('DataTable')
        if (framework === 'react') expect(emitted.code).toContain('SamplesViewStates')
      }
    },
  )
})
