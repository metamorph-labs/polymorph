import { accessibilityFaults } from '@polymorph/engine/testing'
import { decide, oneOffs, type Project } from '@polymorph/project'
import { setMode } from '@polymorph/theme'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import {
  applied,
  card,
  clear,
  drawPart,
  inspecting,
  partsProject,
  SETTINGS,
  WELCOME,
} from '../blocks/parts.fixture'
import type { StudioSlotProps } from '../shell/slots'
import { AdjustSection } from './AdjustSection'
import { OneOffsList } from './OneOffsList'

/**
 * The one-off question and the list of one-offs in a real browser: a look the system does not give
 * a member asks whether to make it just here or in the system, each answer makes its change with
 * the reason, a one-off is undone from the list, and one-offs repeated in two places are folded
 * into the system after the question names what that reaches.
 */

const BECAUSE = 'The offer sits on a photograph'

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

afterEach(clear)

const InspectedAdjust = inspecting(AdjustSection)

function Parts(props: StudioSlotProps) {
  return (
    <>
      <InspectedAdjust {...props} />
      <OneOffsList {...props} />
    </>
  )
}

const draw = (project: Project = partsProject()) =>
  drawPart((props) => <Parts {...props} />, project, { screen: WELCOME, selection: ['n_offer000'] })

/** Asks for large corners on the selected card, and answers the question one way. */
async function largeCorners(way: 'Just here' | 'Update the system', because = BECAUSE) {
  await userEvent.click(page.getByRole('combobox', { name: 'Corners' }))
  await userEvent.click(page.getByRole('option', { name: 'Large corners' }))
  await expect
    .element(page.getByRole('dialog', { name: 'Large corners for this Card?' }))
    .toBeVisible()
  // The choice's mark is drawn for the eye only, so a pointer picks it by its words.
  await userEvent.click(page.getByRole('dialog').getByText(way, { exact: true }))
  await expect.element(page.getByRole('radio', { name: new RegExp(way) })).toBeChecked()
  await userEvent.type(page.getByRole('textbox', { name: 'Why' }), because)
  await userEvent.click(page.getByRole('button', { name: 'Make the change' }))
}

describe('the one-off question', () => {
  it('makes the change just here, lists it, and undoes it from the list', async () => {
    const drawn = draw()
    await largeCorners('Just here')
    const offer = drawn.project().screens[WELCOME]!.root.children?.[2]
    expect(offer).toMatchObject({
      id: 'n_offer000',
      props: { patch: { $object: { radius: 'lg' } } },
      exception: { rung: 3, because: BECAUSE },
    })
    expect(drawn.sent.at(-1)?.details.label).toBe('Card: large corners, just here')
    await expect
      .element(page.getByRole('button', { name: 'Card: large corners', exact: true }))
      .toBeVisible()
    await expect.element(page.getByText(`On “Welcome view”. ${BECAUSE}`)).toBeVisible()
    expect(await accessibilityFaults(drawn.host)).toEqual([])

    await userEvent.click(page.getByRole('button', { name: 'Actions for Card: large corners' }))
    await userEvent.click(page.getByRole('menuitem', { name: 'Undo the one-off' }))
    expect(oneOffs(drawn.project())).toEqual([])
    expect(drawn.project().screens[WELCOME]!.root.children?.[2]).toEqual(
      card('n_offer000', 'n_book0000'),
    )
    await expect.element(page.getByText(/Every screen follows your system/)).toBeVisible()
  })

  it('updates the system instead, so every card follows, and lists no one-off', async () => {
    const drawn = draw()
    await largeCorners('Update the system')
    expect(drawn.project().systems['plain']?.overrides?.exceptions).toContainEqual({
      component: 'card',
      family: 'radius',
      class: 'surface',
      step: 'lg',
      because: BECAUSE,
    })
    expect(oneOffs(drawn.project())).toEqual([])
    expect(drawn.sent.at(-1)?.details.label).toBe('Plain: every Card gets large corners')
  })

  it('asks for a reason of a few words before either change', async () => {
    const drawn = draw()
    const steps = drawn.sent.length
    await largeCorners('Just here', 'Photo')
    await expect.element(page.getByText('Say why in a few words, at least four.')).toBeVisible()
    expect(drawn.sent.length).toBe(steps)
  })
})

describe('folding one-offs into the system', () => {
  it('folds a one-off repeated on two screens, once the question names what it reaches', async () => {
    let project = applied(partsProject(), [
      {
        type: 'element.insert',
        screen: SETTINGS,
        parent: 'n_setroot0',
        index: 1,
        node: card('n_offertwo', 'n_booktwo0'),
      },
    ])
    for (const [screen, id] of [
      [WELCOME, 'n_offer000'],
      [SETTINGS, 'n_offertwo'],
    ] as const) {
      const decision = decide(project, screen, id, { kind: 'radius', step: 'lg' }, BECAUSE, {
        registry: REGISTRY,
      })
      if (!decision.oneOff.ok) throw new Error('refused')
      project = applied(project, decision.oneOff.ops)
    }
    const drawn = draw(project)
    await expect.element(page.getByText('Card: large corners in 2 places')).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: 'Fold into the system' }))
    const question = page.getByRole('dialog', {
      name: 'Every Card in “plain” gets large corners?',
    })
    await expect.element(question).toBeVisible()
    await expect.element(question.getByText(/2 one-offs are undone/)).toBeVisible()
    await userEvent.click(question.getByRole('button', { name: 'Fold into the system' }))
    expect(oneOffs(drawn.project())).toEqual([])
    expect(drawn.project().systems['plain']?.overrides?.exceptions).toHaveLength(1)
    expect(drawn.sent.at(-1)?.details.label).toBe('Plain: every Card gets large corners')
  })
})
