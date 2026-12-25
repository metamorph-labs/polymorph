import { PASTE_IS_UNREADABLE } from '@polymorph/conformance/engines'
import { nodesOf } from '@polymorph/project'
import { Text } from '@polymorph/react-ui'
import { setMode } from '@polymorph/theme'
import { flushSync } from 'react-dom'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import {
  clear,
  drawPart,
  partsProject,
  SETTINGS,
  WELCOME,
  type Drawn,
} from '../blocks/parts.fixture'
import type { StudioSlotProps } from '../shell/slots'
import type { Notice } from '../state/session'
import {
  clipboardCommandFor,
  CLIPBOARD_COMMANDS,
  clipboardKeys,
  useClipboardEvents,
} from './commands'
import { decodeClip, heldClip, holdClip } from './format'

/**
 * Copy, cut and paste in a real browser, on the page's own clipboard events as Command or Control
 * with C, X and V raise them: a copy goes onto the system clipboard, a paste onto another screen
 * gets ids of its own and is selected, a cut takes the elements away, and a paste the screen
 * cannot hold is refused with the reason and makes no step.
 */

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

afterEach(() => {
  clear()
  holdClip(null)
  window.getSelection()?.removeAllRanges()
})

/** A part that listens for the page's clipboard events, as Studio's page does. */
function Listening({ notify, ...props }: StudioSlotProps & { notify: (notice: Notice) => void }) {
  useClipboardEvents(props, notify)
  return <Text>Screens</Text>
}

/** Raises a clipboard event on the page and gives back what it carried. */
function raise(type: 'copy' | 'cut' | 'paste', text?: string): DataTransfer {
  const data = new DataTransfer()
  if (text !== undefined) data.setData('text/plain', text)
  document.body.dispatchEvent(
    new ClipboardEvent(type, { clipboardData: data, bubbles: true, cancelable: true }),
  )
  return data
}

function draw(selection: string[], screen = WELCOME) {
  const notify = vi.fn<(notice: Notice) => void>()
  const drawn = drawPart((props) => <Listening {...props} notify={notify} />, partsProject(), {
    screen,
    selection,
  })
  /** Changes the view and draws the change before the next event. */
  const show = (change: Parameters<typeof drawn.views.set>[0]) =>
    flushSync(() => drawn.views.set(change))
  return { ...drawn, notify, show }
}

describe('copy and paste', () => {
  it.skipIf(PASTE_IS_UNREADABLE)(
    'copies a card onto the clipboard and pastes it on another screen with ids of its own',
    () => {
      const drawn = draw(['n_offer000'])
      const copied = raise('copy').getData('text/plain')
      expect(decodeClip(copied)?.nodes.map((node) => node.id)).toEqual(['n_offer000'])
      expect(heldClip()).toBe(copied)

      drawn.show({ screen: SETTINGS, selection: ['n_settitle'] })
      raise('paste', copied)
      const settings = drawn.project().screens[SETTINGS]!
      const pasted = settings.root.children?.[1] as { id: string; component: string }
      expect(pasted.component).toBe('Card')
      const before = new Set(
        nodesOf(drawn.project().screens[WELCOME]!.root).map(({ node }) => node.id),
      )
      for (const { node } of nodesOf(pasted as never)) expect(before.has(node.id)).toBe(false)
      expect(drawn.views.getSnapshot()).toMatchObject({ screen: SETTINGS, selection: [pasted.id] })
      expect(drawn.sent.at(-1)?.details.label).toBe('Paste 1 element on “Settings view”')
      expect(drawn.notify).not.toHaveBeenCalled()
    },
  )

  it('cuts, and pastes the last copy made here when the clipboard holds nothing', () => {
    const drawn = draw(['n_hello000'])
    raise('cut')
    expect(
      nodesOf(drawn.project().screens[WELCOME]!.root).map(({ node }) => node.id),
    ).not.toContain('n_hello000')
    expect(drawn.views.getSnapshot().selection).toEqual([])
    drawn.show({ screen: SETTINGS, selection: [] })
    raise('paste')
    const children = drawn.project().screens[SETTINGS]!.root.children ?? []
    expect(children.at(-1)).toMatchObject({ component: 'Text', children: ['Welcome'] })
  })

  it('refuses a paste the screen cannot hold, with the reason, and makes no step', () => {
    const drawn = draw(['n_book0000'])
    const copied = raise('copy').getData('text/plain')
    const steps = drawn.sent.length
    // After the card's text, the Button would be a second main action in the card.
    drawn.show({ selection: ['n_offer00t'] })
    raise('paste', copied)
    expect(drawn.sent.length).toBe(steps)
    expect(drawn.notify).toHaveBeenCalledOnce()
    const notice = drawn.notify.mock.calls[0]![0]
    expect(notice.title).toBe('This can’t be pasted here')
    expect(notice.description).toMatch(/^A second main Button in this Card/)
    expect(notice.description).not.toContain('`')
  })

  it.skipIf(PASTE_IS_UNREADABLE)(
    'refuses text that is not a copy from Studio, and leaves a text field’s own paste alone',
    () => {
      const drawn = draw([])
      raise('paste', 'Welcome back')
      expect(drawn.notify.mock.calls[0]?.[0].description).toMatch(/isn’t elements from Studio/)
      const field = document.createElement('input')
      document.body.append(field)
      field.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData: new DataTransfer(),
          bubbles: true,
          cancelable: true,
        }),
      )
      field.remove()
      expect(drawn.notify).toHaveBeenCalledOnce()
    },
  )
})

describe('the clipboard’s keys', () => {
  const keys = (
    key: string,
    extra: Partial<Record<'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey', boolean>> = {},
  ) => ({
    key,
    metaKey: false,
    ctrlKey: true,
    shiftKey: false,
    altKey: false,
    ...extra,
  })

  it('are Command or Control with C, X and V, outside a text field', () => {
    expect(CLIPBOARD_COMMANDS.map((command) => command.id)).toEqual(['cut', 'copy', 'paste'])
    expect(clipboardCommandFor(keys('c'))?.id).toBe('copy')
    expect(clipboardCommandFor(keys('X', { metaKey: true, ctrlKey: false }))?.id).toBe('cut')
    expect(clipboardCommandFor(keys('v'))?.id).toBe('paste')
    expect(clipboardCommandFor(keys('v', { shiftKey: true }))).toBeNull()
    expect(clipboardCommandFor(keys('c', { ctrlKey: false }))).toBeNull()
    const field = document.createElement('input')
    expect(clipboardCommandFor(keys('c'), field)).toBeNull()
  })

  /** What the page hands its key commands: the slot as it is now. */
  const slotOf = (drawn: Drawn): StudioSlotProps => ({
    project: drawn.project(),
    writable: true,
    dispatch: drawn.dispatch,
    view: drawn.views.getSnapshot(),
    setView: (change) => flushSync(() => drawn.views.set(change)),
    registry: REGISTRY,
  })

  it.skipIf(PASTE_IS_UNREADABLE)(
    'carry copy and paste on the browser’s events that follow them, as one step',
    () => {
      const drawn = draw(['n_offer000'])
      const [command] = clipboardKeys(drawn.notify)
      // The key keeps its own meaning, so the browser raises its event.
      expect(command!.run(keys('c'), document.body, slotOf(drawn))).toBe(false)
      const copied = raise('copy').getData('text/plain')
      expect(decodeClip(copied)?.nodes.map((node) => node.id)).toEqual(['n_offer000'])

      drawn.show({ screen: SETTINGS, selection: ['n_settitle'] })
      const steps = drawn.sent.length
      command!.run(keys('v'), document.body, slotOf(drawn))
      raise('paste', copied)
      expect(drawn.sent.length).toBe(steps + 1)
      expect(drawn.sent.at(-1)?.details.label).toBe('Paste 1 element on “Settings view”')
      expect(drawn.notify).not.toHaveBeenCalled()
    },
  )

  it('copy when the browser raises no event, once the key’s own action is over', async () => {
    const drawn = draw(['n_hello000'])
    const [command] = clipboardKeys(drawn.notify)
    command!.run(keys('c'), document.body, slotOf(drawn))
    expect(heldClip()).toBeNull()
    await vi.waitFor(() =>
      expect(decodeClip(heldClip() ?? '')?.nodes.map((node) => node.id)).toEqual(['n_hello000']),
    )
  })

  it('leave the key to the browser with nothing selected to copy, or words selected', () => {
    const drawn = draw([])
    const [command] = clipboardKeys(drawn.notify)
    expect(command!.run(keys('c'), document.body, slotOf(drawn))).toBe(false)
    expect(raise('copy').getData('text/plain')).toBe('')
    drawn.show({ selection: ['n_hello000'] })
    window.getSelection()?.selectAllChildren(drawn.host)
    command!.run(keys('c'), document.body, slotOf(drawn))
    expect(raise('copy').getData('text/plain')).toBe('')
    expect(heldClip()).toBeNull()
  })
})
