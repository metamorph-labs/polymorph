import { reconcile, toFiles, type Project, type ScreenElement } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { smallProject } from '../storage/project.fixture'
import { changesInWords } from './changes'
import { conflictChoices, conflictsInWords } from './conflicts'

/**
 * A change made outside Studio in a designer's words: the lines that say what it did to the
 * project, and the questions it asks where it met a change of Studio's own.
 */

const SCREEN = 'scr_welcome0'
const FILE = 'screens/welcome-view.json'

/** The small project, changed by `change` on a copy. */
function changed(change: (project: Project) => void): Project {
  const project = smallProject()
  change(project)
  return project
}

/** The element of the welcome screen with `id`, which a test changes. */
function element(project: Project, id: string): ScreenElement {
  const root = project.screens[SCREEN]!.root
  const found = (root.children as ScreenElement[]).find((child) => child.id === id)
  if (found === undefined) throw new Error(`no element ${id}`)
  return found
}

const relabel = (text: string) =>
  changed((project) => {
    element(project, 'n_start000').props = { ...element(project, 'n_start000').props, label: text }
  })

describe('what a change made outside Studio did, in words', () => {
  it('says that an element reads something else now, on its screen, and shows it there', () => {
    expect(changesInWords(smallProject(), relabel('Begin'))).toEqual([
      {
        key: expect.any(String) as string,
        title: 'Button “Start” now reads “Begin”',
        where: 'On “Welcome view”',
        target: { kind: 'screen', screen: SCREEN, selection: ['n_start000'] },
      },
    ])
  })

  it('names the elements added, removed, changed and moved, once each', () => {
    const after = changed((project) => {
      const root = project.screens[SCREEN]!.root
      const children = root.children as ScreenElement[]
      const start = element(project, 'n_start000')
      start.props = { ...start.props, variant: 'ghost' }
      root.children = [
        start,
        {
          id: 'n_card0000',
          component: 'Card',
          props: { title: 'News' },
          children: [{ id: 'n_inner000', component: 'Text', children: ['Fresh'] }],
        },
        children[1]!,
      ]
    })
    expect(changesInWords(smallProject(), after).map((line) => line.title)).toEqual([
      'Added Card “News”',
      'Removed Image “Relay”',
      'Changed the variant of Button “Start”',
      'Moved Button “Start” in Stack',
    ])
  })

  it('says what changed in a system and the project in the design panel’s words', () => {
    const after = changed((project) => {
      project.manifest.name = 'Courier'
      project.systems['plain']!.axes.density = 'comfortable'
      project.canvas.notes.push({
        id: 'nte_second00',
        x: 0,
        y: 0,
        width: 200,
        text: 'Two',
        kind: 'note',
      })
    })
    const lines = changesInWords(smallProject(), after)
    expect(lines.map(({ title, where }) => [title, where])).toEqual([
      ['Renamed the project to “Courier”', undefined],
      ['Spacing is now Roomy', 'The system “plain”'],
      ['Added a note', 'On the canvas'],
    ])
    expect(lines[1]?.target).toEqual({
      kind: 'system',
      pairing: { system: 'plain', palette: 'neutral' },
    })
  })

  it('is nothing when nothing changed', () => {
    expect(changesInWords(smallProject(), smallProject())).toEqual([])
  })
})

describe('the questions a change made outside Studio asks', () => {
  const base = toFiles(smallProject())

  it('asks once for an element both changed, with what each side holds and what it was', () => {
    const merge = reconcile(base, toFiles(relabel('Begin')), toFiles(relabel('Go')))
    const questions = conflictsInWords(merge.conflicts, relabel('Begin'))
    expect(questions).toEqual([
      {
        id: `${FILE} #n_start000`,
        path: FILE,
        at: ['#n_start000.props.label'],
        title: 'Button “Begin” on “Welcome view”',
        rows: [{ what: 'Label', mine: '“Begin”', theirs: '“Go”', before: '“Start”' }],
        target: { kind: 'screen', screen: SCREEN, selection: ['n_start000'] },
      },
    ])
    const answered = (answer: 'mine' | 'theirs') =>
      reconcile(
        base,
        toFiles(relabel('Begin')),
        toFiles(relabel('Go')),
        conflictChoices(questions, { [questions[0]!.id]: answer }),
      )
    expect(answered('theirs').conflicts).toEqual([])
    expect(answered('theirs').files.get(FILE)).toBe(toFiles(relabel('Go')).get(FILE))
    expect(answered('mine').files.get(FILE)).toBe(toFiles(relabel('Begin')).get(FILE))
  })

  it('asks about an element one side removed, and an answer keeps or lets it go', () => {
    const ours = changed((project) => {
      const root = project.screens[SCREEN]!.root
      root.children = (root.children as ScreenElement[]).filter(
        (child) => child.id !== 'n_hello000',
      )
    })
    const theirs = changed((project) => {
      element(project, 'n_hello000').children = ['Hello']
    })
    const merge = reconcile(base, toFiles(ours), toFiles(theirs))
    const questions = conflictsInWords(merge.conflicts, ours)
    expect(questions.map(({ title, rows, at }) => ({ title, rows, at }))).toEqual([
      {
        title: 'Text “Welcome” on “Welcome view”',
        rows: [{ what: null, mine: 'Removed', theirs: 'Changed' }],
        at: ['#n_hello000'],
      },
    ])
    const kept = reconcile(
      base,
      toFiles(ours),
      toFiles(theirs),
      conflictChoices(questions, { [questions[0]!.id]: 'theirs' }),
    )
    expect(kept.files.get(FILE)).toBe(toFiles(theirs).get(FILE))
  })

  it('asks about a system by the design panel’s words, and a whole file by what it holds', () => {
    const spacing = (density: 'compact' | 'comfortable') =>
      changed((project) => {
        project.systems['plain']!.axes.density = density
      })
    const system = reconcile(base, toFiles(spacing('compact')), toFiles(spacing('comfortable')))
    expect(
      conflictsInWords(system.conflicts, spacing('compact')).map(({ title, rows }) => ({
        title,
        rows,
      })),
    ).toEqual([
      {
        title: 'The system “plain”',
        rows: [{ what: 'Spacing', mine: 'Compact', theirs: 'Roomy', before: 'Standard' }],
      },
    ])

    const picture = (byte: number) =>
      new Map(base).set('assets/images/logo.png', new Uint8Array([byte]))
    const image = reconcile(base, picture(1), picture(2))
    const questions = conflictsInWords(image.conflicts, smallProject())
    expect(questions.map(({ title, rows, at }) => ({ title, rows, at }))).toEqual([
      {
        title: 'The image “Logo”',
        rows: [{ what: null, mine: 'Changed', theirs: 'Changed' }],
        at: ['$'],
      },
    ])
    const taken = reconcile(
      base,
      picture(1),
      picture(2),
      conflictChoices(questions, { 'assets/images/logo.png': 'theirs' }),
    )
    expect(taken.files.get('assets/images/logo.png')).toEqual(new Uint8Array([2]))
  })
})
