import { accessibilityFaults } from '@polymorph/engine/testing'
import { toast, Toaster } from '@polymorph/react-ui'
import { setMode } from '@polymorph/theme'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import { clear, drawPart, type Drawn } from '../blocks/parts.fixture'
import { openComments, resetCommentsView, useCommentsView } from '../comments/view'
import type { StudioSlotProps } from '../shell/slots'
import { smallProject } from '../storage/project.fixture'
import { NOTE_KEYS } from './commands'
import { NoteInspector } from './NoteInspector'
import { NotesLayer } from './NotesLayer'
import { notesView, resetNotesView, selectNotes } from './view'

/**
 * Notes and labels on the canvas in a real browser, as a designer uses them: N adds a note with
 * its text ready to type, a note moves and changes width by keys and by the pointer, Command or
 * Control with D duplicates it, Delete removes it with the thread on it, and its inspector changes
 * its kind. A run of one key is one step of undo.
 */

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

afterEach(() => {
  toast.dismiss()
  clear()
  resetNotesView()
  resetCommentsView()
})

const FIRST = 'nte_first000'

/** The canvas is scrolled so the small project's note, at (0, 900), is drawn at (100, 100). */
const ORIGIN = { x: 100, y: -800 }

function Layer(props: StudioSlotProps) {
  return (
    <>
      <NotesLayer
        {...props}
        zoom={1}
        origin={ORIGIN}
        frameBoxes={new Map()}
        elementBoxes={() => null}
      />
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

const note = (name: string) => page.getByRole('button', { name })

/** A pointer pressed on an element, moved by `dx` and `dy`, and lifted. */
function drag(target: Element, dx: number, dy: number) {
  const box = target.getBoundingClientRect()
  const from = { clientX: box.left + 10, clientY: box.top + 10 }
  const to = { clientX: from.clientX + dx, clientY: from.clientY + dy }
  const init = { bubbles: true, cancelable: true, pointerId: 5, button: 0, isPrimary: true }
  target.dispatchEvent(new PointerEvent('pointerdown', { ...init, ...from }))
  target.dispatchEvent(new PointerEvent('pointermove', { ...init, ...to }))
  target.dispatchEvent(new PointerEvent('pointerup', { ...init, ...to }))
}

describe('a note on the canvas', () => {
  it('is added with N, typed into where it is, and named by its words', async () => {
    const drawn = drawPart((props) => <Layer {...props} />, smallProject())
    // The layer reports the middle of the canvas on show once it is measured.
    await expect.poll(() => NOTE_KEYS.run(keys('n'), document.body, slotOf(drawn))).toBe(true)
    const editor = page.getByRole('textbox', { name: 'Text of the note' })
    await expect.element(editor).toHaveFocus()
    await userEvent.keyboard('Ask Ana about the empty state')
    await userEvent.keyboard('{Escape}')
    await expect.element(note('Note: Ask Ana about the empty state')).toHaveFocus()
    const added = drawn.project().canvas.notes.at(-1)!
    expect(added).toMatchObject({ kind: 'note', text: 'Ask Ana about the empty state' })
    expect(drawn.sent.map((each) => each.details.label)).toEqual(['Add a note', 'Edit the note'])
    expect(notesView()).toEqual({ selected: [added.id], editing: null })

    // T adds a label, which Enter ends.
    expect(NOTE_KEYS.run(keys('t'), document.body, slotOf(drawn))).toBe(true)
    await userEvent.keyboard('Onboarding{Enter}')
    expect(drawn.project().canvas.notes.at(-1)).toMatchObject({ kind: 'label', text: 'Onboarding' })
    await expect.element(page.getByRole('heading', { name: 'Onboarding' })).toBeVisible()

    // The keys do nothing while the person types or holds a modifier.
    const field = document.createElement('input')
    expect(NOTE_KEYS.run(keys('n'), field, slotOf(drawn))).toBe(false)
    expect(NOTE_KEYS.run({ ...keys('n'), metaKey: true }, document.body, slotOf(drawn))).toBe(false)
    expect(await accessibilityFaults(drawn.host)).toEqual([])
  })

  it('moves and changes width by keys, each run of a key one step', async () => {
    const drawn = drawPart((props) => <Layer {...props} />, smallProject())
    const first = note('Note: First run only.')
    await userEvent.click(first)
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}')
    expect(drawn.project().canvas.notes[0]).toMatchObject({ x: 24, y: 900 })
    await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}')
    expect(drawn.project().canvas.notes[0]).toMatchObject({ x: 24, y: 964 })
    await userEvent.keyboard('{Alt>}{ArrowRight}{ArrowRight}{/Alt}')
    expect(drawn.project().canvas.notes[0]!.width).toBe(352)
    await expect.element(page.getByText('Width 352')).toBeInTheDocument()

    // Three presses of one arrow merge into one step of undo; the next key starts another.
    const tags = drawn.sent.map((each) => each.details.tag)
    expect(tags).toHaveLength(6)
    expect(new Set(tags.slice(0, 3)).size).toBe(1)
    expect(tags[3]).not.toBe(tags[0])
    expect(tags[4]).toBe(tags[5])
    expect(tags[4]).not.toBe(tags[3])
  })

  it('moves by a drag, and a drag of its edge sets its width', async () => {
    const drawn = drawPart((props) => <Layer {...props} />, smallProject())
    const face = note('Note: First run only.').element()
    drag(face, 40, 20)
    await expect.poll(() => drawn.project().canvas.notes[0]).toMatchObject({ x: 40, y: 920 })
    expect(notesView().selected).toEqual([FIRST])
    const edge = face.parentElement!.querySelector('[aria-hidden="true"]')!
    drag(edge, 60, 0)
    await expect.poll(() => drawn.project().canvas.notes[0]!.width).toBe(380)
    expect(drawn.sent.map((each) => each.details.label)).toEqual([
      'Move the note',
      'Resize the note',
    ])
  })

  it('is duplicated and deleted by keys, with the thread on it', async () => {
    const project = smallProject()
    project.comments.push({
      id: 'thr_onnote00',
      on: { note: FIRST },
      resolved: false,
      comments: [{ id: 'cmt_onnote00', author: 'Ada', at: '2026-12-20T10:00:00.000Z', text: 'Hm' }],
    })
    const drawn = drawPart((props) => <Layer {...props} />, project)
    await userEvent.click(note('Note: First run only.'))
    await userEvent.keyboard('{Control>}d{/Control}')
    expect(drawn.project().canvas.notes).toHaveLength(2)
    // The copy is drawn over the note, so the note is reached by focus, as by Tab.
    selectNotes([FIRST])
    ;(note('Note: First run only.').first().element() as HTMLElement).focus()
    await userEvent.keyboard('{Delete}')
    expect(drawn.project().canvas.notes.map((each) => each.id)).not.toContain(FIRST)
    expect(drawn.project().comments.map((each) => each.id)).toEqual(['thr_start000'])
    await expect.element(page.getByText('Its comment thread was deleted with it')).toBeVisible()
  })
})

describe('a note’s inspector', () => {
  /** The inspector of the small project's note, and the panel's state as the page reads it. */
  function Inspector(props: StudioSlotProps) {
    const comments = useCommentsView()
    return (
      <>
        <NoteInspector {...props} note={FIRST} />
        <p>{comments.draft === null ? 'No draft' : `Draft on ${JSON.stringify(comments.draft)}`}</p>
      </>
    )
  }

  it('changes the kind, the text and the width, and starts a comment on the note', async () => {
    const drawn = drawPart((props) => <Inspector {...props} />, smallProject())
    await userEvent.click(page.getByRole('radio', { name: 'Label' }))
    expect(drawn.project().canvas.notes[0]!.kind).toBe('label')
    const text = page.getByRole('textbox', { name: 'Text' })
    await userEvent.click(text)
    await userEvent.keyboard('{End} Then never.')
    expect(drawn.project().canvas.notes[0]!.text).toBe('First run only. Then never.')
    const typed = drawn.sent.filter((each) => each.details.tag === `note-text:${FIRST}`)
    expect(typed.length).toBeGreaterThan(1)
    const width = page.getByRole('textbox', { name: 'Width' })
    await userEvent.clear(width)
    await userEvent.type(width, '400{Tab}')
    expect(drawn.project().canvas.notes[0]!.width).toBe(400)
    await userEvent.click(page.getByRole('button', { name: 'Comment on it' }))
    await expect.element(page.getByText(`Draft on {"note":"${FIRST}"}`)).toBeVisible()
    expect(await accessibilityFaults(drawn.host)).toEqual([])
    openComments({})
  })
})
