import { accessibilityFaults } from '@polymorph/engine/testing'
import { toast, Toaster } from '@polymorph/react-ui'
import { setMode } from '@polymorph/theme'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import { clear, drawPart, type Drawn } from '../blocks/parts.fixture'
import { notesView, resetNotesView } from '../notes/view'
import type { StudioSlotProps } from '../shell/slots'
import { smallProject } from '../storage/project.fixture'
import { AUTHOR_KEY } from './author'
import { COMMENT_KEYS } from './commands'
import { CommentPinsLayer, CommentPinsOverlay } from './CommentPins'
import { CommentsPanel } from './CommentsPanel'
import { LazyCommentsPanel } from './LazyCommentsPanel'
import { commentsView, openComments, resetCommentsView } from './view'

/**
 * Comments in a real browser, as a designer and a colleague use them: the name asked once before
 * the first comment and kept, a comment started on a selected element, a reply, resolving and
 * reopening, the thread's place shown, a thread that lost its place pinned again, and the pins on
 * the canvas and the stage that open a thread.
 */

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

beforeEach(() => {
  localStorage.removeItem(AUTHOR_KEY)
})

afterEach(() => {
  toast.dismiss()
  clear()
  resetCommentsView()
  resetNotesView()
  localStorage.removeItem(AUTHOR_KEY)
})

const SCREEN = 'scr_welcome0'

function Panel(props: StudioSlotProps) {
  return (
    <>
      <CommentsPanel {...props} />
      <Toaster />
    </>
  )
}

/** The props the page hands a part, as a key command is given them. */
const slotOf = (drawn: Drawn): StudioSlotProps => ({
  project: drawn.project(),
  writable: true,
  dispatch: drawn.dispatch,
  view: drawn.views.getSnapshot(),
  setView: drawn.views.set,
  registry: REGISTRY,
})

const keys = (key: string) => ({
  key,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
})

describe('the Comments panel', () => {
  it('asks the name once, then starts, answers, resolves and reopens a thread', async () => {
    const project = smallProject()
    project.comments = []
    const drawn = drawPart((props) => <Panel {...props} />, project, {
      screen: SCREEN,
      selection: ['n_start000'],
    })
    openComments()
    await expect.element(page.getByText('No open comments.', { exact: false })).toBeVisible()
    await expect
      .element(page.getByText('On Button “Start” on Welcome view.', { exact: false }))
      .toBeVisible()

    // C starts a comment on what is selected.
    expect(COMMENT_KEYS.run(keys('c'), document.body, slotOf(drawn))).toBe(true)
    expect(commentsView().draft).toEqual({ screen: SCREEN, element: 'n_start000' })
    const field = page.getByRole('textbox', { name: 'Comment' })
    await expect.element(field).toHaveFocus()
    await userEvent.keyboard('The button reads too quiet.')
    await userEvent.click(page.getByRole('button', { name: 'Comment', exact: true }))

    // The name is asked before the first comment, and the comment goes once it is given.
    const name = page.getByRole('textbox', { name: 'Name' })
    await expect.element(name).toHaveFocus()
    await userEvent.keyboard('Ana')
    await userEvent.click(page.getByRole('button', { name: 'Keep this name' }))
    expect(localStorage.getItem(AUTHOR_KEY)).toBe('Ana')
    const thread = drawn.project().comments[0]!
    expect(thread).toMatchObject({
      on: { screen: SCREEN, element: 'n_start000' },
      resolved: false,
      comments: [{ author: 'Ana', text: 'The button reads too quiet.' }],
    })
    expect(commentsView().thread).toBe(thread.id)
    await expect.element(page.getByText('You comment as Ana.')).toBeVisible()

    // A reply goes with Command or Control and Enter, and the name is not asked again.
    await userEvent.click(page.getByRole('textbox', { name: 'Reply' }))
    await userEvent.keyboard('Agreed.{Control>}{Enter}{/Control}')
    expect(drawn.project().comments[0]!.comments.map((each) => each.text)).toEqual([
      'The button reads too quiet.',
      'Agreed.',
    ])
    await expect.element(page.getByRole('textbox', { name: 'Reply' })).toHaveValue('')

    await userEvent.click(page.getByRole('button', { name: 'Resolve' }))
    expect(drawn.project().comments[0]!.resolved).toBe(true)
    await userEvent.click(page.getByRole('button', { name: 'Reopen' }))
    expect(drawn.project().comments[0]!.resolved).toBe(false)
    expect(drawn.sent.map((each) => each.details.label)).toEqual([
      'Add a comment',
      'Reply to a comment',
      'Resolve a comment',
      'Reopen a comment',
    ])
    expect(await accessibilityFaults(drawn.host)).toEqual([])

    // Back in the list, the thread is listed with its author and its place.
    await userEvent.click(page.getByRole('button', { name: 'All comments' }))
    await expect
      .element(page.getByText('Ana · Button “Start” on Welcome view · 1 reply'))
      .toBeVisible()
    expect(await accessibilityFaults(drawn.host)).toEqual([])

    // A reply is deleted alone.
    await userEvent.click(page.getByRole('button', { name: /^The button reads too quiet/ }))
    await userEvent.click(page.getByRole('button', { name: 'Delete the reply' }))
    expect(drawn.project().comments[0]!.comments).toHaveLength(1)
  })

  it('shows a thread’s place, and pins a thread that lost its element to its screen', async () => {
    localStorage.setItem(AUTHOR_KEY, 'Bo')
    const project = smallProject()
    project.comments.push({
      id: 'thr_lost0000',
      on: { screen: SCREEN, element: 'n_gone0000' },
      resolved: false,
      comments: [
        { id: 'cmt_lost0000', author: 'Bo', at: '2026-12-21T08:00:00.000Z', text: 'Lost' },
      ],
    })
    const drawn = drawPart((props) => <Panel {...props} />, project, { screen: null })
    openComments()
    await expect.element(page.getByText('Lost its place')).toBeVisible()

    await userEvent.click(page.getByRole('button', { name: /^Bigger\?/ }))
    await userEvent.click(page.getByRole('button', { name: 'Show where it is' }))
    expect(drawn.views.getSnapshot()).toMatchObject({ screen: SCREEN, selection: ['n_start000'] })

    await userEvent.click(page.getByRole('button', { name: 'All comments' }))
    await userEvent.click(page.getByRole('button', { name: /^Lost/ }))
    await expect.element(page.getByText('This comment lost its place')).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: 'Pin it to the screen' }))
    expect(drawn.project().comments.map((each) => [each.id, each.on])).toEqual([
      ['thr_start000', { screen: SCREEN, element: 'n_start000' }],
      ['thr_lost0000', { screen: SCREEN }],
    ])
    await expect.element(page.getByText('This comment lost its place')).not.toBeInTheDocument()

    // Deleting the thread's only comment deletes the thread and goes back to the list.
    await userEvent.click(page.getByRole('button', { name: 'Delete the thread' }))
    expect(drawn.project().comments.map((each) => each.id)).toEqual(['thr_start000'])
    expect(commentsView().thread).toBeNull()
  })

  it('starts a comment on a selected note and shows the note', async () => {
    localStorage.setItem(AUTHOR_KEY, 'Bo')
    const drawn = drawPart((props) => <Panel {...props} />, smallProject(), { screen: SCREEN })
    openComments({ draft: { note: 'nte_first000' } })
    await expect.element(page.getByText('On Note: First run only.')).toBeVisible()
    await userEvent.keyboard('Is this still true?')
    await userEvent.click(page.getByRole('button', { name: 'Comment', exact: true }))
    expect(drawn.project().comments.at(-1)).toMatchObject({ on: { note: 'nte_first000' } })
    await userEvent.click(page.getByRole('button', { name: 'Show the note' }))
    expect(notesView().selected).toEqual(['nte_first000'])
  })

  it('reads in a tab that cannot be changed, with nothing that writes', async () => {
    // Drawn as the page places it, loaded the first time it is drawn.
    const drawn = drawPart(
      (props) => <LazyCommentsPanel {...props} writable={false} />,
      smallProject(),
      {
        screen: SCREEN,
      },
    )
    openComments({ thread: 'thr_start000' })
    await expect.element(page.getByRole('button', { name: 'Resolve' })).toBeDisabled()
    await expect.element(page.getByRole('textbox', { name: 'Reply' })).toBeDisabled()
    await expect
      .element(page.getByRole('button', { name: 'Delete the thread' }))
      .not.toBeInTheDocument()
    expect(await accessibilityFaults(drawn.host)).toEqual([])
  })
})

describe('the pins', () => {
  it('draws a pin with the author’s face on the canvas and the stage, which opens its thread', async () => {
    const project = smallProject()
    const frames = new Map([['frm_welcome0', { x: 0, y: 0, width: 390, height: 844 }]])
    const boxes = new Map([['n_start000', { x: 20, y: 700, width: 350, height: 44 }]])
    const drawn = drawPart(
      (props) => (
        <>
          <CommentPinsLayer
            {...props}
            zoom={0.5}
            origin={{ x: 100, y: 50 }}
            frameBoxes={frames}
            elementBoxes={() => boxes}
          />
          <CommentPinsOverlay
            project={props.project}
            screen={SCREEN}
            state={null}
            scale={1}
            width={390}
            boxes={boxes}
          />
        </>
      ),
      project,
    )
    const pins = page.getByRole('button', { name: 'Comment by Ada: Bigger?' })
    await expect.element(pins.first()).toBeVisible()
    expect(pins.elements()).toHaveLength(2)

    // On the canvas the pin sits inside the element's top end corner: (100 + 370 × 0.5, 50 + 700 × 0.5).
    const pin = pins.first().element().closest<HTMLElement>('[data-pin]')!
    expect(parseFloat(pin.style.left)).toBe(285)
    expect(parseFloat(pin.style.top)).toBe(400)

    await userEvent.click(pins.first())
    expect(commentsView()).toMatchObject({ open: true, thread: 'thr_start000' })
    await expect.element(pins.first()).toHaveAttribute('aria-pressed', 'true')
    expect(await accessibilityFaults(drawn.host)).toEqual([])
  })
})
