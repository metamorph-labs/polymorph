import { accessibilityFaults } from '@polymorph/engine/testing'
import { blockReach, nodesOf, type Project } from '@polymorph/project'
import { setMode } from '@polymorph/theme'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import type { StudioSlotProps } from '../shell/slots'
import { BlockSection } from './BlockSection'
import { BLOCK_KEYS, savesBlock } from './commands'
import { memberRequest, BlocksList } from './BlocksList'
import { dispatchThroughBlocks } from './dispatch'
import { clear, drawPart, inspecting, partsProject, SETTINGS, WELCOME } from './parts.fixture'

/**
 * Blocks in a real browser, as a designer makes them: elements saved as a block where they are,
 * the block placed on two screens from the list, a change made once inside one placement reaching
 * every placement, a placement detached into plain elements, and the hint that a block copied with
 * other words wants a member with options.
 */

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

afterEach(clear)

const InspectedBlock = inspecting(BlockSection)

/** The list and the inspector's block section, as the page places them. */
function Parts(props: StudioSlotProps) {
  return (
    <>
      <BlocksList {...props} />
      <InspectedBlock {...props} />
    </>
  )
}

/** The placements of a block on a screen, by id, in document order. */
const placements = (project: Project, screen: string, block: string) =>
  nodesOf(project.screens[screen]!.root).flatMap(({ node }) =>
    '$block' in node && node.$block === block ? [node.id] : [],
  )

describe('a block, from saving it to detaching it', () => {
  it('is saved, placed twice, changed once everywhere, and detached', async () => {
    const drawn = drawPart((props) => <Parts {...props} />, partsProject(), {
      screen: WELCOME,
      selection: ['n_offer000'],
    })

    // Save the selected card as a block: it stays where it was, as the block's first placement.
    await userEvent.click(page.getByRole('button', { name: 'Save as block' }))
    const name = page.getByRole('textbox', { name: 'Name' })
    await expect.element(name).toHaveValue('Card')
    await userEvent.clear(name)
    await userEvent.type(name, 'Offer card')
    await userEvent.click(page.getByRole('button', { name: 'Save the block' }))
    const block = Object.values(drawn.project().blocks)[0]!
    expect(block).toMatchObject({
      name: 'Offer card',
      root: { id: 'n_offer000', component: 'Card' },
    })
    const [first] = placements(drawn.project(), WELCOME, block.id)
    expect(drawn.views.getSnapshot().selection).toEqual([first])
    expect(drawn.sent.at(-1)?.details.label).toBe('Save as block “Offer card”')
    await expect
      .element(page.getByLabelText('Blocks').getByText('Placed once, on “Welcome view”'))
      .toBeVisible()

    // Place it after the settings title, then after the welcome text, from the list.
    drawn.views.set({ screen: SETTINGS, selection: ['n_settitle'] })
    await userEvent.click(page.getByRole('button', { name: 'Offer card', exact: true }))
    drawn.views.set({ screen: WELCOME, selection: ['n_hello000'] })
    await userEvent.click(page.getByRole('button', { name: 'Offer card', exact: true }))
    const welcome = placements(drawn.project(), WELCOME, block.id)
    const settings = placements(drawn.project(), SETTINGS, block.id)
    expect(welcome).toHaveLength(2)
    expect(settings).toHaveLength(1)
    expect(drawn.project().screens[SETTINGS]!.root.children?.[1]).toEqual({
      $block: block.id,
      id: settings[0],
    })
    expect(drawn.views.getSnapshot().selection).toEqual([welcome[0]])
    await expect
      .element(page.getByLabelText('Blocks').getByText('Placed 3 times on 2 screens'))
      .toBeVisible()

    // Inside a placement, the inspector says first that a change reaches every place.
    const inside = `${settings[0]}/n_offer00t`
    drawn.views.set({ screen: SETTINGS, selection: [inside] })
    await expect.element(page.getByText('A change here changes the block')).toBeVisible()
    await expect.element(page.getByText(/2 other places as well as this one/)).toBeVisible()

    // One change, made where the block is placed on settings, is the block's.
    const through = dispatchThroughBlocks(drawn.project(), REGISTRY, drawn.dispatch)
    const changed = through(
      [
        {
          type: 'element.setText',
          screen: SETTINGS,
          id: inside,
          index: 0,
          text: 'Two weeks in Porto.',
        },
      ],
      { label: 'Offer card: text' },
    )
    expect(changed).toEqual({ ok: true })
    expect(drawn.sent.at(-1)?.ops.map((op) => op.type)).toEqual(['block.set'])
    expect(drawn.project().blocks[block.id]!.root.children?.[0]).toMatchObject({
      children: ['Two weeks in Porto.'],
    })
    expect(blockReach(drawn.project(), block.id).count).toBe(3)

    // Detach the settings placement: plain elements with ids of their own, the change kept.
    drawn.views.set({ screen: SETTINGS, selection: [settings[0]!] })
    await userEvent.click(page.getByRole('button', { name: 'Detach', exact: true }))
    const copy = drawn.project().screens[SETTINGS]!.root.children?.[1]
    expect(copy).toMatchObject({
      component: 'Card',
      children: [{ component: 'Text', children: ['Two weeks in Porto.'] }, { component: 'Button' }],
    })
    expect((copy as { id: string }).id).not.toBe('n_offer000')
    expect(drawn.views.getSnapshot().selection).toEqual([(copy as { id: string }).id])
    expect(blockReach(drawn.project(), block.id).count).toBe(2)
    expect(await accessibilityFaults(drawn.host)).toEqual([])
  })

  it('says a block copied with other words wants a member with options', async () => {
    const drawn = drawPart((props) => <Parts {...props} />, partsProject(), {
      screen: WELCOME,
      selection: ['n_offer000'],
    })
    await userEvent.click(page.getByRole('button', { name: 'Save as block' }))
    await userEvent.click(page.getByRole('button', { name: 'Save the block' }))
    const block = Object.values(drawn.project().blocks)[0]!
    const [placement] = placements(drawn.project(), WELCOME, block.id)
    drawn.views.set({ selection: [placement!] })
    await userEvent.click(page.getByRole('button', { name: 'Detach', exact: true }))
    const copy = drawn.project().screens[WELCOME]!.root.children?.[2] as {
      children: { id: string }[]
    }
    drawn.dispatch(
      [
        {
          type: 'element.setText',
          screen: WELCOME,
          id: copy.children[0]!.id,
          index: 0,
          text: 'A week in Rome.',
        },
      ],
      { label: 'Card: text' },
    )
    await expect.element(page.getByText('“Card” is copied with other words')).toBeVisible()
    await expect
      .element(page.getByText(/differs only in its text \(Text\) in one other place/))
      .toBeVisible()
    expect(page.getByRole('button', { name: 'Copy the request' })).toBeTruthy()
    expect(
      memberRequest(block, [{ screen: WELCOME, element: copy.children[0]!.id, differs: ['Text'] }]),
    ).toContain('Please add a member for the block “Card” (blocks/card.json).')
  })

  it('says why elements cannot be a block', async () => {
    const drawn = drawPart((props) => <Parts {...props} />, partsProject(), {
      screen: WELCOME,
      selection: ['n_hello000', 'n_offer00t'],
    })
    await userEvent.click(page.getByRole('button', { name: 'Save as block' }))
    await userEvent.click(page.getByRole('button', { name: 'Save the block' }))
    await expect.element(page.getByText('This can’t be a block yet')).toBeVisible()
    expect(Object.keys(drawn.project().blocks)).toEqual([])
  })
})

describe('Save as block from the keyboard', () => {
  const keys = {
    key: '˚',
    code: 'KeyK',
    metaKey: true,
    ctrlKey: false,
    shiftKey: false,
    altKey: true,
  }

  it('is Command or Control with Alt and K, outside a text field', () => {
    expect(savesBlock(keys)).toBe(true)
    expect(savesBlock({ ...keys, code: undefined, key: 'k' })).toBe(true)
    expect(savesBlock({ ...keys, altKey: false })).toBe(false)
    expect(savesBlock(keys, document.createElement('textarea'))).toBe(false)
  })

  it('opens the question while the block section is drawn, and keeps its meaning otherwise', async () => {
    const drawn = drawPart((props) => <Parts {...props} />, partsProject(), {
      screen: WELCOME,
      selection: ['n_offer000'],
    })
    const [command] = BLOCK_KEYS
    const slot = (): StudioSlotProps => ({
      project: drawn.project(),
      writable: true,
      dispatch: drawn.dispatch,
      view: drawn.views.getSnapshot(),
      setView: drawn.views.set,
      registry: REGISTRY,
    })
    expect(command!.run(keys, document.body, slot())).toBe(true)
    await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Card')
    clear()
    expect(command!.run(keys, document.body, slot())).toBe(false)
  })
})
