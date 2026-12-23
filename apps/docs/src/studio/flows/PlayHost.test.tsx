import { toFiles } from '@polymorph/project'
import { Button } from '@polymorph/react-ui'
import { DATA_ATTRS, setMode } from '@polymorph/theme'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import { loadTestStarter } from '../starter/starter.fixture'
import { StudioProvider } from '../state/context'
import { cleanUp, testSession } from '../state/session.fixture'
import { STUDIO_PAIRING } from '../StudioPage'
import { canvasSelection, selectOnCanvas } from './canvas-selection'
import { FOLLOW_KEYS, FollowArrowsHost } from './FollowArrows'
import { PlayHost, usePlayCommand } from './PlayHost'

/**
 * Play and the list of arrows to follow, placed in Studio's provider as the page places them,
 * over a session that opened the starter project: the bar's Play command opens the player from
 * the frame selected on the canvas and Close ends it, and F lists the arrows that leave the
 * selected frame and follows one.
 */

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

afterEach(async () => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
  await cleanUp()
})

/** The bar's Play command, drawn as a button. */
function PlayButton() {
  const command = usePlayCommand()
  return <Button label={command.label} disabled={command.disabled} onClick={command.onSelect} />
}

async function open() {
  const starter = await loadTestStarter()
  const { session } = testSession({ loadStarter: () => Promise.resolve(toFiles(starter)) })
  expect(await session.newProject({ kind: 'starter', name: 'Northbeam' })).toBe(true)
  host = document.createElement('main')
  host.setAttribute(DATA_ATTRS.system, STUDIO_PAIRING.system)
  host.setAttribute(DATA_ATTRS.palette, STUDIO_PAIRING.palette)
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() =>
    drawn.render(
      <StudioProvider session={session} registry={REGISTRY}>
        <PlayHost pairing={STUDIO_PAIRING}>
          <PlayButton />
          <FollowArrowsHost />
        </PlayHost>
      </StudioProvider>,
    ),
  )
  return session
}

describe('Play and following arrows, placed in Studio', () => {
  it('plays from the frame selected on the canvas, and closes', async () => {
    const session = await open()
    session.view.set(selectOnCanvas(['frm_signin00']))
    await userEvent.click(page.getByRole('button', { name: 'Play' }))
    const player = page.getByRole('dialog', { name: 'Play' })
    await expect.element(player).toBeVisible()
    await expect.element(player.getByRole('heading', { level: 2, name: 'Sign in' })).toBeVisible()
    await userEvent.click(player.getByRole('button', { name: 'Close' }))
    await expect.poll(() => document.querySelector('[data-player]')).toBeNull()
  })

  it('lists the arrows that leave the selected frame on F, and follows one', async () => {
    const session = await open()
    session.view.set(selectOnCanvas(['frm_inbox000']))
    const slot = {
      project: session.store.getSnapshot().project!,
      writable: true,
      dispatch: () => ({ ok: true }) as const,
      view: session.view.getSnapshot(),
      setView: session.view.set,
      registry: REGISTRY,
    }
    const keys = { key: 'f', shiftKey: false, metaKey: false, ctrlKey: false, altKey: false }
    flushSync(() => {
      expect(FOLLOW_KEYS.run(keys, document.body, slot)).toBe(true)
    })
    await expect.element(page.getByRole('dialog', { name: 'Arrows that leave here' })).toBeVisible()
    await userEvent.keyboard('{Enter}')
    expect(canvasSelection(session.view.getSnapshot())).toEqual(['frm_ticket00'])
    await expect
      .poll(() => page.getByRole('dialog', { name: 'Arrows that leave here' }).query())
      .toBeNull()
  })
})
