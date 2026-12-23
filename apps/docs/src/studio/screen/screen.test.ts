import { applyAll, type Project, type Screen, type ScreenElement } from '@polymorph/project'
import { VOCABULARY } from '@polymorph/screen/vocabulary'
import { describe, expect, it } from 'vitest'

import { loadStarter } from '../starter/starter'
import {
  duplicateSelection,
  moveSelection,
  parentOfSelection,
  removeSelection,
  ungroupSelection,
} from './commands'
import { boxesOf, nodeAt, reachable } from './hit'
import {
  addressedPlace,
  contentOf,
  depths,
  inspected,
  isPlaceId,
  layersOf,
  liveSelection,
  placeId,
  propWords,
  textTarget,
  type Layer,
} from './layers'
import { codeName, screenTitle, titleFault } from './names'

/**
 * The screen's tree as the layers read it, the names a designer reads, the stage's hit test, and
 * what the layers' keys do to the selection, over the starter project.
 */

const project: Project = await loadStarter()
const byName = (name: string): Screen =>
  Object.values(project.screens).find((screen) => screen.name === name) as Screen
const signIn = byName('SignIn')

/** Every row of some layers, depth first. */
const rows = (layers: readonly Layer[]): Layer[] =>
  layers.flatMap((layer) => [layer, ...rows(layer.children)])

/** Applies an edit's operations, as the store does. */
function applied(ops: Parameters<typeof applyAll>[1]): Project {
  const result = applyAll(project, ops, { registry: VOCABULARY })
  if (!result.ok) throw new Error(result.faults.map((fault) => fault.message).join('; '))
  return result.project
}

describe('a screen’s name', () => {
  it('reads as words in sentence case, and writes back as the same code name', () => {
    expect(screenTitle('SignIn')).toBe('Sign in')
    expect(screenTitle('OTPSetup')).toBe('OTP setup')
    expect(screenTitle('Step2Details')).toBe('Step 2 details')
    expect(screenTitle('HTMLView')).toBe('HTML view')
    expect(screenTitle('Inbox')).toBe('Inbox')
    for (const screen of Object.values(project.screens)) {
      expect(codeName(screenTitle(screen.name))).toBe(screen.name)
    }
    for (const name of ['OTPSetup', 'Step2Details', 'HTMLView', 'ATest', 'WelcomeView']) {
      expect(codeName(screenTitle(name))).toBe(name)
    }
  })

  it('turns a designer’s words into a code name, and says why some words cannot name a screen', () => {
    expect(codeName('Sign in')).toBe('SignIn')
    expect(codeName('  résumé  — draft ')).toBe('ResumeDraft')
    expect(titleFault('Sign in again', project, signIn.id)).toBeNull()
    expect(titleFault('sign in', project, signIn.id)).toBeNull()
    expect(titleFault('Inbox', project, signIn.id)).toBe('Another screen is called “Inbox”.')
    expect(titleFault('2 factor', project, signIn.id)).toBe('Start the name with a letter.')
    expect(titleFault(' – ', project, signIn.id)).toBe('Give the screen a name.')
  })
})

describe('the layers', () => {
  it('list each element by its member and its text, with its places before its children', () => {
    const [root] = layersOf(signIn, project, 'st_signin01')
    expect(root?.name).toBe('Auth page')
    expect(root?.content).toBe('Sign in')
    const top = root!.children.map((layer) => `${layer.kind} ${layer.name}`)
    expect(top.slice(0, 2)).toEqual(['place Brand', 'place Card footer'])
    expect(top.slice(2)).toContain('element Form field')
    expect(root!.children[0]!.id).toBe(placeId(root!.id, 'brand'))
    expect(isPlaceId(root!.children[0]!.id)).toBe(true)
    expect(root!.children[0]!.children[0]).toMatchObject({ name: 'Badge', content: 'Northbeam' })
    const email = rows([root!]).find((layer) => layer.content === 'Email')!
    expect(email.name).toBe('Form field')
    expect(email.children[0]).toMatchObject({ name: 'Input', content: 'priya@northbeam.example' })
  })

  it('show what bound text says in the state on show, else the data’s name in words', () => {
    const text = (path: string) =>
      ({ id: 'n_bound000', component: 'Text', children: [{ $: path }] }) as unknown as ScreenElement
    expect(contentOf(text('ticket.subject'), { ticket: { subject: 'Late parcel' } })).toBe(
      'Late parcel',
    )
    expect(contentOf(text('ticket.subject'))).toBe('Ticket › Subject')
  })

  it('show the empty places they are given after the places that hold something', () => {
    const empty = new Map([[signIn.root.id, ['footer', 'brand']]])
    const [root] = layersOf(signIn, project, null, empty)
    const top = root!.children.map((layer) => `${layer.kind} ${layer.name}`)
    // The brand holds a Badge already, so it is listed once, where it was.
    expect(top.slice(0, 3)).toEqual(['place Brand', 'place Card footer', 'place Footer'])
    expect(root!.children[2]).toMatchObject({
      id: placeId(signIn.root.id, 'footer'),
      content: 'Nothing yet',
      children: [],
    })
  })

  it('mark what the state on show does not draw', () => {
    const shown = (state: string) =>
      rows(layersOf(signIn, project, state)).find((layer) => layer.content === 'One-time code')!
    expect(shown('st_signin01').shown).toBe(false)
    expect(shown('st_signin02').shown).toBe(true)
  })

  it('show a placed block by its name, and a list drawn from the data as such', () => {
    const relay = Object.values(project.screens).find((screen) =>
      JSON.stringify(screen.root).includes('"$block"'),
    )!
    const all = rows(layersOf(relay, project, null))
    expect(all.some((layer) => layer.kind === 'block' && layer.name === 'RelayAccount')).toBe(true)
    const repeated = Object.values(project.screens)
      .flatMap((screen) => rows(layersOf(screen, project, null)))
      .find((layer) => layer.drawn?.startsWith('For each item of'))
    expect(repeated).toBeDefined()
  })

  it('name props in words, and find an element’s text to edit in place', () => {
    expect(propWords('cardFooter')).toBe('Card footer')
    expect(propWords('aria-label')).toBe('Aria label')
    expect(contentOf({ id: 'n_a0000000', component: 'Stack' })).toBeNull()
    expect(textTarget({ id: 'n_a0000000', component: 'Text', children: ['Hi'] })).toEqual({
      kind: 'child',
      index: 0,
      text: 'Hi',
    })
    expect(
      textTarget({ id: 'n_a0000000', component: 'Button', props: { label: 'Go', size: 'sm' } }),
    ).toEqual({ kind: 'prop', name: 'label', text: 'Go' })
    expect(
      textTarget({ id: 'n_a0000000', component: 'Input', props: { value: { $: 'email' } } }),
    ).toBeNull()
  })
})

describe('the selection', () => {
  it('drops the ids the screen on show no longer holds, and keeps the same list otherwise', () => {
    const view = { screen: signIn.id, selection: ['n_umck6cv2', 'n_gone0000'] }
    expect(liveSelection(project, view)).toEqual(['n_umck6cv2'])
    const held = { screen: signIn.id, selection: ['n_umck6cv2'] }
    expect(liveSelection(project, held)).toBe(held.selection)
    // An id of another screen is not on show.
    expect(
      liveSelection(project, { screen: byName('Inbox').id, selection: ['n_umck6cv2'] }),
    ).toEqual([])
  })

  it('keeps an element of a placed block by its address, and reads it in the block', () => {
    const inbox = byName('Inbox')
    const address = 'n_331bivsp/n_p0xmhxj2'
    const view = { screen: inbox.id, selection: [address, 'n_331bivsp/n_gone0000'] }
    expect(liveSelection(project, view)).toEqual([address])
    const read = inspected(project, { screen: inbox.id, selection: [address] })!
    expect(read.ids).toEqual([address])
    // The node is named by its address, so a change to it reaches the block.
    expect(read.places[0]?.node).toMatchObject({ id: address, component: 'AppShell.UserCard' })
    expect(addressedPlace(project, inbox, 'n_331bivsp/n_gone0000')).toBeUndefined()
    // The layers list it inside its placement, by its address.
    const placed = rows(layersOf(inbox, project, null)).find((layer) => layer.id === 'n_331bivsp')
    expect(placed?.children.map((layer) => layer.id)).toEqual([address])
  })

  it('reads the selection against the screen, each with its place', () => {
    const read = inspected(project, { screen: signIn.id, selection: ['n_umck6cv2'] })!
    expect(read.screen.id).toBe(signIn.id)
    expect(read.places[0]?.parent?.id).toBe('n_ms928xvo')
    expect(inspected(project, { screen: null, selection: [] })?.screen.id).toBe(
      project.manifest.screens[0],
    )
  })
})

describe('the stage’s hit test', () => {
  it('finds the deepest element under a point, and counts a block’s boxes toward its placement', () => {
    const depth = depths(signIn)
    const boxes = boxesOf({
      n_ppngxbqa: { x: 0, y: 0, width: 400, height: 800 },
      n_ms928xvo: { x: 20, y: 400, width: 360, height: 100 },
      n_umck6cv2: { x: 20, y: 400, width: 360, height: 40 },
    })
    expect(nodeAt(boxes, depth, 30, 410)).toBe('n_umck6cv2')
    expect(nodeAt(boxes, depth, 30, 480)).toBe('n_ms928xvo')
    expect(nodeAt(boxes, depth, 5, 5)).toBe('n_ppngxbqa')
    expect(nodeAt(boxes, depth, 500, 5)).toBeNull()
    const placed = boxesOf({
      'n_place000/n_a0000000': { x: 0, y: 0, width: 10, height: 10 },
      'n_place000/n_b0000000': { x: 20, y: 20, width: 10, height: 10 },
    })
    expect(placed.get('n_place000')).toEqual({ x: 0, y: 0, width: 30, height: 30 })
    expect(placed.get('n_place000/n_b0000000')).toEqual({ x: 20, y: 20, width: 10, height: 10 })
  })

  it('reaches inside a placed block once it or an element inside it is selected', () => {
    const inbox = byName('Inbox')
    const all = depths(inbox, project)
    const address = 'n_331bivsp/n_p0xmhxj2'
    expect(all.get(address)).toBe((all.get('n_331bivsp') ?? 0) + 1)
    const boxes = boxesOf({ [address]: { x: 0, y: 0, width: 10, height: 10 } })
    expect(nodeAt(boxes, reachable(all, []), 5, 5)).toBe('n_331bivsp')
    expect(nodeAt(boxes, reachable(all, ['n_331bivsp']), 5, 5)).toBe(address)
    expect(nodeAt(boxes, reachable(all, [address]), 5, 5)).toBe(address)
  })
})

describe('the layers’ keys', () => {
  const ids = (() => {
    let n = 0
    return () => `n_copy${String(n++).padStart(4, '0')}`
  })()

  it('remove the selection in one step, and select the next sibling', () => {
    const edit = removeSelection(project, signIn, ['n_mq60tj44'])
    expect(edit.ok).toBe(true)
    if (!edit.ok) return
    expect(edit.label).toBe('Remove Form field')
    expect(edit.selection).toEqual(['n_qnzqz4z8'])
    const after = applied(edit.ops)
    expect(JSON.stringify(after.screens[signIn.id])).not.toContain('n_mq60tj44')
    expect(removeSelection(project, signIn, [signIn.root.id])).toEqual({
      ok: false,
      reason: 'The screen’s outermost element can’t be removed.',
    })
  })

  it('leave a prop’s list of one element as its one value after a remove', () => {
    const inbox = project.screens['scr_inbox000']!
    const sidebar = inbox.root.props?.['sidebar'] as { id: string }[]
    expect(sidebar).toHaveLength(2)
    const edit = removeSelection(project, inbox, [sidebar[0]!.id])
    expect(edit.ok).toBe(true)
    if (!edit.ok) return
    const done = applyAll(project, edit.ops, { registry: VOCABULARY })
    if (!done.ok) throw new Error(done.faults.map((fault) => fault.message).join('; '))
    const after = done.project.screens[inbox.id]!.root.props?.['sidebar']
    expect(Array.isArray(after)).toBe(false)
    expect((after as { id: string }).id).toBe(sidebar[1]!.id)
    // Undone, the list is as it was.
    const undone = applyAll(done.project, done.inverse, { registry: VOCABULARY })
    expect(undone.ok && undone.project.screens[inbox.id]!.root.props?.['sidebar']).toEqual(sidebar)
  })

  it('duplicate the selection with fresh ids, right after each', () => {
    const edit = duplicateSelection(project, signIn, ['n_umck6cv2'], ids)
    expect(edit.ok).toBe(true)
    if (!edit.ok) return
    const after = applied(edit.ops).screens[signIn.id]!
    const stack = JSON.stringify(after.root)
    expect(stack.indexOf(edit.selection[0]!)).toBeGreaterThan(stack.indexOf('n_umck6cv2'))
    expect(edit.label).toBe('Duplicate Button')
    // The brand is the one value its prop holds.
    const one = duplicateSelection(project, signIn, ['n_a1w00hfw'], ids)
    expect(one.ok).toBe(false)
  })

  it('move an element up and down among its siblings, and say when it can go no further', () => {
    const up = moveSelection(project, signIn, ['n_qnzqz4z8'], 'up')
    expect(up.ok).toBe(true)
    if (!up.ok) return
    const root = applied(up.ops).screens[signIn.id]!.root
    expect((root.children?.[0] as { id: string }).id).toBe('n_qnzqz4z8')
    expect(up.label).toBe('Move Form field up')
    const first = moveSelection(project, signIn, ['n_mq60tj44'], 'up')
    expect(first).toEqual({ ok: false, reason: 'It’s already first in its place.' })
    expect(parentOfSelection(signIn, ['n_umck6cv2'])).toBe('n_ms928xvo')
    expect(parentOfSelection(signIn, [signIn.root.id])).toBeNull()
  })

  it('ungroup an element: what it holds takes its place, and is selected', () => {
    const edit = ungroupSelection(project, signIn, ['n_ms928xvo'])
    expect(edit.ok).toBe(true)
    if (!edit.ok) return
    expect(edit.label).toBe('Ungroup Stack')
    const stack = signIn.root.children?.find(
      (child) => (child as { id?: string }).id === 'n_ms928xvo',
    ) as { children: { id: string }[] }
    const held = stack.children.map((child) => child.id)
    expect(edit.selection).toEqual(held)
    const root = applied(edit.ops).screens[signIn.id]!.root
    const ids = (root.children ?? []).map((child) => (child as { id: string }).id)
    expect(ids).not.toContain('n_ms928xvo')
    expect(ids.slice(-held.length)).toEqual(held)
  })

  it('ungroup the outermost element when it holds one element, which becomes the outermost', () => {
    const wrapped = applied([
      {
        type: 'element.wrap',
        screen: signIn.id,
        id: signIn.root.id,
        wrapper: { id: 'n_wrapper0', component: 'Stack', props: { gap: 4 } },
      },
    ])
    const screen = wrapped.screens[signIn.id]!
    expect(screen.root.id).toBe('n_wrapper0')
    const edit = ungroupSelection(wrapped, screen, ['n_wrapper0'])
    expect(edit.ok).toBe(true)
    if (!edit.ok) return
    expect(edit.selection).toEqual([signIn.root.id])
    const after = applyAll(wrapped, edit.ops, { registry: VOCABULARY })
    expect(after.ok && after.project.screens[signIn.id]!.root.id).toBe(signIn.root.id)
  })

  it('refuse to ungroup what would lose something, and say why', () => {
    expect(ungroupSelection(project, signIn, ['n_a1w00hfw'])).toEqual({
      ok: false,
      reason: 'Badge holds words, so it can’t be ungrouped.',
    })
    expect(ungroupSelection(project, signIn, ['n_umck6cv2'])).toEqual({
      ok: false,
      reason: 'Button holds nothing to ungroup.',
    })
    expect(ungroupSelection(project, signIn, [signIn.root.id])).toEqual({
      ok: false,
      reason: 'Auth page holds elements in brand too, so it can’t be ungrouped.',
    })
    expect(ungroupSelection(project, signIn, ['n_mq60tj44', 'n_qnzqz4z8']).ok).toBe(false)
  })
})
