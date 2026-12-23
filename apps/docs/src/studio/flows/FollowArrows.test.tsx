import { accessibilityFaults } from '@polymorph/engine/testing'
import type { Project } from '@polymorph/project'
import { DATA_ATTRS, setMode } from '@polymorph/theme'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import { loadTestStarter } from '../starter/starter.fixture'
import { START, type StudioView } from '../state/view-store'
import { STUDIO_PAIRING } from '../StudioPage'
import { selectOnCanvas } from './canvas-selection'
import { FOLLOW_KEYS, FollowArrows, followedFrame, followKeyOf } from './FollowArrows'

/**
 * Following arrows by keyboard in a real browser, over the starter project, whose inbox's table
 * opens the ticket: F lists the arrows that leave the selected frame and Shift with F those that
 * arrive at it, and choosing one by keyboard follows it to the frame at its other end.
 */

const starter: Project = await loadTestStarter()

const INBOX_FRAME = 'frm_inbox000'
const TICKET_FRAME = 'frm_ticket00'
const SETTINGS_FRAME = 'frm_settings'

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

afterEach(() => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
})

function draw(frame: string, way: 'leave' | 'arrive') {
  const onFollow = vi.fn()
  const onClose = vi.fn()
  host = document.createElement('main')
  host.setAttribute(DATA_ATTRS.system, STUDIO_PAIRING.system)
  host.setAttribute(DATA_ATTRS.palette, STUDIO_PAIRING.palette)
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() =>
    drawn.render(
      <FollowArrows
        project={starter}
        frame={frame}
        way={way}
        onClose={onClose}
        onFollow={onFollow}
      />,
    ),
  )
  return { onFollow, onClose }
}

const keys = (key: string, shiftKey = false) => ({
  key,
  shiftKey,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
})

describe('following arrows by keyboard', () => {
  it('takes F and Shift with F while a frame is selected on the canvas', () => {
    expect(followKeyOf(keys('f'), document.body)).toBe('leave')
    expect(followKeyOf(keys('F', true), document.body)).toBe('arrive')
    expect(followKeyOf(keys('f'), document.createElement('textarea'))).toBeNull()
    expect(followKeyOf(keys('g'), document.body)).toBeNull()

    const slot = (view: Partial<StudioView>) => ({
      project: starter,
      writable: true,
      dispatch: () => ({ ok: true }) as const,
      view: { ...START, ...view },
      setView: () => {},
      registry: REGISTRY,
    })
    expect(FOLLOW_KEYS.run(keys('f'), document.body, slot({}))).toBe(false)
    const selected = selectOnCanvas(['arw_inbox001', INBOX_FRAME])
    expect(followedFrame({ ...START, ...selected })).toBe(INBOX_FRAME)
    expect(FOLLOW_KEYS.run(keys('f'), document.body, slot({ ...selected, area: 'sheet' }))).toBe(
      false,
    )
    expect(FOLLOW_KEYS.run(keys('f'), document.body, slot(selected))).toBe(true)
  })

  it('lists the arrows that leave a frame, and follows one by keyboard', async () => {
    const { onFollow, onClose } = draw(INBOX_FRAME, 'leave')
    const dialog = page.getByRole('dialog', { name: 'Arrows that leave here' })
    await expect.element(dialog).toBeVisible()
    await expect
      .element(page.getByRole('option', { name: 'Data table “Tickets” opens Ticket' }))
      .toBeVisible()
    expect(await accessibilityFaults(dialog.element() as HTMLElement)).toEqual([])
    await userEvent.keyboard('{Enter}')
    expect(onFollow).toHaveBeenCalledWith(TICKET_FRAME)
    expect(onClose).toHaveBeenCalled()
  })

  it('lists the arrows that arrive at a frame, and says when there is none', async () => {
    const { onFollow } = draw(TICKET_FRAME, 'arrive')
    await userEvent.click(page.getByRole('option', { name: 'From Inbox: Data table “Tickets”' }))
    expect(onFollow).toHaveBeenCalledWith(INBOX_FRAME)

    root?.unmount()
    host?.remove()
    draw(SETTINGS_FRAME, 'leave')
    await expect.element(page.getByRole('status')).toHaveTextContent('No arrow leaves this frame.')
  })
})
