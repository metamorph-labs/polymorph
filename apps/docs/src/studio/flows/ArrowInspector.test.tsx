import { accessibilityFaults } from '@polymorph/engine/testing'
import type { Project } from '@polymorph/project'
import { setMode } from '@polymorph/theme'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { installThemes } from '../../themes'
import { clear, drawPart } from '../blocks/parts.fixture'
import { loadTestStarter } from '../starter/starter.fixture'
import { ArrowInspector } from './ArrowInspector'
import { canvasSelection, selectOnCanvas } from './canvas-selection'

/**
 * An arrow's inspector in a real browser, over the starter project's one arrow: it says where the
 * arrow starts, points it at another screen as one step, and deletes it.
 */

const starter: Project = await loadTestStarter()
const ARROW = 'arw_inbox001'

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

afterEach(clear)

const draw = () =>
  drawPart((slot) => <ArrowInspector {...slot} arrow={ARROW} />, starter, selectOnCanvas([ARROW]))

describe('an arrow’s inspector', () => {
  it('says where the arrow starts and points it at another screen', async () => {
    const drawn = draw()
    await expect.element(page.getByText('Data table “Tickets” on Inbox')).toBeVisible()
    expect(await accessibilityFaults(drawn.host)).toEqual([])
    await userEvent.click(page.getByRole('combobox', { name: 'Opens', exact: true }))
    await userEvent.click(page.getByRole('option', { name: 'Settings', exact: true }))
    expect(drawn.project().canvas.arrows[0]?.to).toEqual({ screen: 'scr_settings' })
    expect(drawn.sent).toHaveLength(1)
    expect(drawn.sent[0]?.ops).toEqual([
      { type: 'arrow.set', id: ARROW, to: { screen: 'scr_settings' } },
    ])
  })

  it('deletes the arrow and takes it out of the selection', async () => {
    const drawn = draw()
    await userEvent.click(page.getByRole('button', { name: 'Delete arrow' }))
    expect(drawn.project().canvas.arrows).toEqual([])
    expect(canvasSelection(drawn.views.getSnapshot())).toEqual([])
  })
})
