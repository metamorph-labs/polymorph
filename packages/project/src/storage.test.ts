import { describe, expect, it } from 'vitest'

import { fromFiles, toFiles } from './files'
import {
  createHistory,
  head,
  nameVersion,
  perform,
  projectAt,
  record,
  sameContent,
  startLog,
  toLog,
  type History,
  type Log,
} from './history'
import type { Project, Screen, ScreenElement } from './model'
import { screenFile } from './names'
import { registry, starter, WELCOME } from './project.fixture'
import type { Operation } from './ops'
import {
  bytesOf,
  catchUp,
  changesBetween,
  diffFiles,
  fromStore,
  isHistoryPath,
  isStorePath,
  projectFileName,
  reconcile,
  sameFile,
  OUTSIDE_CHANGES,
  saver,
  toStore,
  UnreadableProject,
  valueAt,
  WHOLE_FILE,
  withChanges,
  type FileChanges,
  type FileContent,
  type ProjectStore,
  type Reconciled,
  type StoredFiles,
} from './storage'

/**
 * Where a project is kept, in the parts that need no browser: the layout's paths, what changed
 * between two sets of files, a saver that writes only that, and the merge of a change made outside
 * Studio with Studio's own. The stores themselves are tested in a browser
 * (`apps/docs/src/studio/storage/`).
 */

const encoder = new TextEncoder()
const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

/** The files with one JSON file changed by `change`, which edits a copy of what it holds. */
function edit<T>(
  files: StoredFiles,
  path: string,
  change: (value: T) => void,
): Map<string, FileContent> {
  const content = files.get(path)
  if (typeof content !== 'string') throw new Error(`${path} is not text`)
  const value = JSON.parse(content) as T
  change(value)
  return new Map(files).set(path, json(value))
}

/** The project the merge's files read as; it fails the test with the checker's faults. */
function read(result: Reconciled): Project {
  const checked = fromFiles(result.files, registry)
  if ('faults' in checked) throw new Error(JSON.stringify(checked.faults, null, 2))
  return checked.project
}

const WELCOME_FILE = screenFile(WELCOME)

/** Finds an element of a screen by its lasting id, wherever it is. */
function element(screen: Screen, id: string): Record<string, unknown> {
  let found: Record<string, unknown> | undefined
  const walk = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(walk)
    else if (typeof value === 'object' && value !== null) {
      const record = value as Record<string, unknown>
      if (record['id'] === id) found = record
      Object.values(record).forEach(walk)
    }
  }
  walk(screen.root)
  if (found === undefined) throw new Error(`no element ${id}`)
  return found
}

const welcomeOf = (project: Project) => project.screens[WELCOME.id] as Screen
const childIds = (value: unknown) =>
  ((value as { children?: { id: string }[] }).children ?? []).map((child) => child.id)

describe('the layout', () => {
  it('names the files of a project and nothing beside them', () => {
    const files = toFiles(starter())
    for (const path of files.keys()) expect(isStorePath(path), path).toBe(true)
    for (const path of [
      'history/.gitignore',
      'history/versions.json',
      'history/log/1.json',
      'history/snapshots/50.json',
      'assets/fonts/inter.woff2',
    ]) {
      expect(isStorePath(path), path).toBe(true)
    }
    for (const path of [
      'README.md',
      'systems/plain.md',
      '.git/HEAD',
      'node_modules/x/package.json',
      'assets/images/.DS_Store',
      'screens/drafts/home.json',
      'screens/.hidden.json',
      'history/log/first.json',
      'history/notes.txt',
      '../project.json',
      '/project.json',
      'assets/videos/intro.mp4',
    ]) {
      expect(isStorePath(path), path).toBe(false)
    }
    expect(isHistoryPath('history/log/1.json')).toBe(true)
    expect(isHistoryPath('screens/history.json')).toBe(false)
  })

  it('names a project file as a person reads its name', () => {
    expect(projectFileName('Relay')).toBe('Relay.polymorph')
    expect(projectFileName('Fernlight app')).toBe('Fernlight app.polymorph')
    expect(projectFileName('A/B: what?')).toBe('A-B- what-.polymorph')
    expect(projectFileName('  ..  ')).toBe('Project.polymorph')
    expect(projectFileName('')).toBe('Project.polymorph')
    expect(projectFileName('x'.repeat(300))).toHaveLength(120 + '.polymorph'.length)
  })
})

describe('what changed between two sets of files', () => {
  const before = toFiles(starter())

  it('is nothing when only the form of a file differs', () => {
    const bytes = new Map([...before].map(([path, content]) => [path, bytesOf(content)]))
    expect(diffFiles(before, bytes)).toEqual({ added: [], changed: [], removed: [] })
    expect(sameFile('é', encoder.encode('é'))).toBe(true)
    expect(sameFile('a', 'b')).toBe(false)
    expect(sameFile(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false)
    expect(sameFile(new Uint8Array([1]), new Uint8Array([1, 2]))).toBe(false)
    expect(sameFile(undefined, undefined)).toBe(true)
    expect(sameFile('a', undefined)).toBe(false)
  })

  it('names each path added, changed and removed, and writes only those', () => {
    const project = starter()
    project.manifest.name = 'Relay two'
    delete project.screens['scr_settings']
    project.manifest.screens = [WELCOME.id]
    project.canvas.frames = project.canvas.frames.filter((frame) => frame.screen === WELCOME.id)
    project.canvas.arrows = []
    project.comments = project.comments.filter((thread) => 'note' in thread.on)
    const renamed = welcomeOf(project)
    renamed.name = 'HelloView'
    const after = toFiles(project)
    const diff = diffFiles(before, after)
    expect(diff).toEqual({
      added: ['screens/hello-view.json'],
      changed: ['canvas.json', 'comments.json', 'project.json'],
      removed: ['screens/settings-view.json', 'screens/welcome-view.json'],
    })
    const changes = changesBetween(before, after)
    expect([...changes.keys()].sort()).toEqual(
      [...diff.added, ...diff.changed, ...diff.removed].sort(),
    )
    expect(changes.get('screens/welcome-view.json')).toBeNull()
    const written = withChanges(before, changes)
    expect(diffFiles(written, after)).toEqual({ added: [], changed: [], removed: [] })
  })
})

/** A store in memory that records each write, and fails the writes it is told to. */
function memoryStore(files: StoredFiles = new Map()) {
  let held = new Map(files)
  const writes: FileChanges[] = []
  let failing = false
  const store: ProjectStore = {
    kind: 'autosave',
    read: async () => new Map(held),
    write: async (changes) => {
      if (failing) throw new Error('the disk is full')
      writes.push(changes)
      held = withChanges(held, changes)
    },
  }
  return {
    store,
    writes,
    held: () => held,
    fail: (next: boolean) => {
      failing = next
    },
  }
}

describe('a project a store cannot read', () => {
  it('says why, in the checker’s faults', () => {
    const error = new UnreadableProject([
      { file: '', path: '$', message: 'this is not a Polymorph project file' },
      { file: 'project.json', path: '$', message: 'the file is not JSON' },
    ])
    expect(error.name).toBe('UnreadableProject')
    expect(error.message).toBe('this is not a Polymorph project file; the file is not JSON')
    expect(error.faults).toHaveLength(2)
    expect(new UnreadableProject([]).message).toBe('the project cannot be read')
  })
})

describe('a saver', () => {
  it('writes only what differs from what the store holds', async () => {
    const first = toFiles(starter())
    const memory = memoryStore(first)
    const save = saver(memory.store, first)
    const project = starter()
    project.manifest.name = 'Relay two'
    expect(await save.save(toFiles(project))).toEqual({
      added: [],
      changed: ['project.json'],
      removed: [],
    })
    expect(memory.writes.map((changes) => [...changes.keys()])).toEqual([['project.json']])
    // Nothing changed: no write.
    await save.save(toFiles(project))
    expect(memory.writes).toHaveLength(1)
    expect(diffFiles(memory.held(), toFiles(project))).toEqual({
      added: [],
      changed: [],
      removed: [],
    })
  })

  it('runs saves one at a time, each against what the one before wrote', async () => {
    const memory = memoryStore()
    const save = saver(memory.store)
    const one = new Map([['project.json', '1']])
    const two = new Map([
      ['project.json', '2'],
      ['canvas.json', '{}'],
    ])
    await Promise.all([save.save(one), save.save(two)])
    expect(memory.writes.map((changes) => Object.fromEntries(changes))).toEqual([
      { 'project.json': '1' },
      { 'project.json': '2', 'canvas.json': '{}' },
    ])
  })

  it('writes the changes again after a save that failed', async () => {
    const memory = memoryStore()
    const save = saver(memory.store)
    const files = new Map([['project.json', '{}']])
    memory.fail(true)
    await expect(save.save(files)).rejects.toThrow('the disk is full')
    expect(save.files.size).toBe(0)
    memory.fail(false)
    await save.save(files)
    expect(memory.writes).toHaveLength(1)
  })

  it('does not write back a change it adopted from outside', async () => {
    const memory = memoryStore()
    const save = saver(memory.store, new Map([['project.json', 'a']]))
    save.adopt(new Map([['project.json', 'b']]))
    await save.save(new Map([['project.json', 'b']]))
    expect(memory.writes).toHaveLength(0)
    save.adopt(new Map([['project.json', null]]))
    expect(save.files.size).toBe(0)
  })
})

describe('a change made outside, merged with Studio’s', () => {
  const base = toFiles(starter())

  it('takes the side that changed a file, and either when both made it the same', () => {
    const theirs = edit<{ name: string }>(base, 'project.json', (manifest) => {
      manifest.name = 'Theirs'
    })
    const ours = new Map(base).set('assets/images/logo.png', new Uint8Array([1, 2, 3]))
    ours.delete('comments.json')
    const result = reconcile(base, ours, theirs)
    expect(result.conflicts).toEqual([])
    expect(result.merged).toEqual([])
    expect(result.files.get('project.json')).toBe(theirs.get('project.json'))
    expect(result.files.get('assets/images/logo.png')).toEqual(new Uint8Array([1, 2, 3]))
    expect(result.files.has('comments.json')).toBe(false)
    const both = reconcile(base, theirs, theirs)
    expect(both.files.get('project.json')).toBe(theirs.get('project.json'))
    // A file both added the same.
    const added = new Map(base).set('screens/new.json', '{}\n')
    expect(reconcile(base, added, added).files.get('screens/new.json')).toBe('{}\n')
  })

  it('is a conflict where both changed a file that is not JSON, keeping Studio’s', () => {
    const path = 'assets/images/logo.png'
    const ours = new Map(base).set(path, new Uint8Array([1]))
    const theirs = new Map(base).set(path, new Uint8Array([2]))
    const result = reconcile(base, ours, theirs)
    expect(result.files.get(path)).toEqual(new Uint8Array([1]))
    expect(result.conflicts).toEqual([
      {
        path,
        base: base.get(path),
        ours: new Uint8Array([1]),
        theirs: new Uint8Array([2]),
        at: [],
        elements: [],
      },
    ])
  })

  it('is a conflict where one side removed a file the other changed', () => {
    const ours = new Map(base)
    ours.delete('canvas.json')
    const theirs = edit<{ notes: { x: number }[] }>(base, 'canvas.json', (canvas) => {
      canvas.notes[0]!.x = 40
    })
    const result = reconcile(base, ours, theirs)
    expect(result.conflicts.map((conflict) => [conflict.path, conflict.ours])).toEqual([
      ['canvas.json', null],
    ])
    expect(result.files.has('canvas.json')).toBe(false)
  })

  it('is a conflict where both added a file, differently', () => {
    const ours = new Map(base).set('screens/new.json', '{"a":1}\n')
    const theirs = new Map(base).set('screens/new.json', '{"a":2}\n')
    expect(reconcile(base, ours, theirs).conflicts.map((conflict) => conflict.path)).toEqual([
      'screens/new.json',
    ])
  })

  it('is a conflict where a JSON file no longer parses on one side', () => {
    const ours = edit<{ name: string }>(base, 'project.json', (manifest) => {
      manifest.name = 'Ours'
    })
    const theirs = new Map(base).set('project.json', '{ "name": ')
    expect(reconcile(base, ours, theirs).conflicts.map((conflict) => conflict.path)).toEqual([
      'project.json',
    ])
  })

  it('keeps Studio’s history, which only Studio writes', () => {
    const ours = new Map(base).set('history/versions.json', '{"versions":[1]}\n')
    const theirs = new Map(base).set('history/versions.json', '{"versions":[2]}\n')
    const result = reconcile(base, ours, theirs)
    expect(result.conflicts).toEqual([])
    expect(result.files.get('history/versions.json')).toBe('{"versions":[1]}\n')
  })

  describe('a JSON file both changed', () => {
    it('merges the keys each side changed', () => {
      const ours = edit<{ name: string }>(base, 'project.json', (manifest) => {
        manifest.name = 'Ours'
      })
      const theirs = edit<{ main: { palette: string } }>(base, 'project.json', (manifest) => {
        manifest.main.palette = 'neutral'
        ;(manifest as unknown as { polymorph: string }).polymorph = '1.0.31'
      })
      const result = reconcile(base, ours, theirs)
      expect(result.conflicts).toEqual([])
      expect(result.merged).toEqual(['project.json'])
      expect(read(result).manifest).toMatchObject({ name: 'Ours', polymorph: '1.0.31' })
    })

    it('merges the screens each side listed, Studio’s first where both added', () => {
      const ours = edit<{ screens: string[] }>(base, 'project.json', (manifest) => {
        manifest.screens.push('scr_oursnew0')
      })
      const theirs = edit<{ screens: string[] }>(base, 'project.json', (manifest) => {
        manifest.screens.push('scr_theirnew')
        manifest.screens.unshift('scr_first000')
      })
      const result = reconcile(base, ours, theirs)
      const manifest = JSON.parse(result.files.get('project.json') as string) as {
        screens: string[]
      }
      expect(manifest.screens).toEqual([
        'scr_first000',
        WELCOME.id,
        'scr_settings',
        'scr_oursnew0',
        'scr_theirnew',
      ])
    })

    it('merges a canvas where one moved a frame and the other added a note', () => {
      const ours = edit<{ frames: { id: string; x: number }[] }>(base, 'canvas.json', (canvas) => {
        canvas.frames[1]!.x = 500
      })
      const theirs = edit<{ notes: object[] }>(base, 'canvas.json', (canvas) => {
        canvas.notes.push({
          id: 'nte_second00',
          x: 0,
          y: 0,
          width: 200,
          text: 'Second',
          kind: 'label',
        })
      })
      const result = reconcile(base, ours, theirs)
      expect(result.conflicts).toEqual([])
      const canvas = read(result).canvas
      expect(canvas.frames[1]).toMatchObject({ id: 'frm_welcome1', x: 500 })
      expect(canvas.notes.map((note) => note.id)).toEqual(['nte_first000', 'nte_second00'])
    })

    it('merges a frame one side moved and the other resized', () => {
      const ours = edit<{ frames: { x: number }[] }>(base, 'canvas.json', (canvas) => {
        canvas.frames[0]!.x = 20
      })
      const theirs = edit<{ frames: { width: number }[] }>(base, 'canvas.json', (canvas) => {
        canvas.frames[0]!.width = 430
      })
      const result = reconcile(base, ours, theirs)
      expect(result.conflicts).toEqual([])
      expect(read(result).canvas.frames[0]).toMatchObject({ x: 20, width: 430 })
    })

    it('is a conflict where both moved one frame, naming the place', () => {
      const move = (x: number) =>
        edit<{ frames: { x: number }[] }>(base, 'canvas.json', (canvas) => {
          canvas.frames[0]!.x = x
        })
      const result = reconcile(base, move(10), move(20))
      expect(result.conflicts.map(({ path, at }) => [path, at])).toEqual([
        ['canvas.json', ['$.frames[frm_welcome0].x']],
      ])
      expect(result.files.get('canvas.json')).toBe(move(10).get('canvas.json'))
    })

    it('takes the order of the side that reordered, and refuses two reorders', () => {
      const order = (frames: string[]) =>
        edit<{ frames: { id: string }[] }>(base, 'canvas.json', (canvas) => {
          canvas.frames = frames.map((id) => canvas.frames.find((frame) => frame.id === id)!)
        })
      const theirs = order(['frm_settings', 'frm_welcome0', 'frm_welcome1'])
      const ours = edit<{ notes: { x: number }[] }>(base, 'canvas.json', (canvas) => {
        canvas.notes[0]!.x = 1
      })
      const result = reconcile(base, ours, theirs)
      expect(read(result).canvas.frames.map((frame) => frame.id)).toEqual([
        'frm_settings',
        'frm_welcome0',
        'frm_welcome1',
      ])
      const twice = reconcile(base, order(['frm_welcome1', 'frm_welcome0', 'frm_settings']), theirs)
      expect(twice.conflicts.map(({ at }) => at)).toEqual([['$.frames']])
    })

    it('merges the comments each side added to a thread', () => {
      const comment = (id: string, text: string) => ({
        id,
        author: 'Ada',
        at: '2026-12-20T11:00:00.000Z',
        text,
      })
      type Threads = { threads: { comments: object[] }[] }
      const ours = edit<Threads>(base, 'comments.json', (document) => {
        document.threads[0]!.comments.push(comment('cmt_ours0000', 'Yes.'))
      })
      const theirs = edit<Threads>(base, 'comments.json', (document) => {
        document.threads[0]!.comments.push(comment('cmt_theirs00', 'Maybe.'))
      })
      const result = reconcile(base, ours, theirs)
      expect(read(result).comments[0]!.comments.map((item) => item.id)).toEqual([
        'cmt_start000',
        'cmt_ours0000',
        'cmt_theirs00',
      ])
    })
  })

  describe('a screen both changed', () => {
    /**
     * The starter's welcome screen with the start button inside a stack of its own, and a second
     * stack beside it.
     */
    const boxed = edit<Screen>(base, WELCOME_FILE, (screen) => {
      const children = screen.root.children as unknown as Record<string, unknown>[]
      const start = children.splice(2, 1)[0]!
      children.splice(
        2,
        0,
        { id: 'n_box00000', component: 'Stack', children: [start] },
        {
          id: 'n_box11111',
          component: 'Stack',
          children: [{ id: 'n_note0000', component: 'Text', children: ['Note'] }],
        },
      )
    })
    const welcome = (files: StoredFiles, change: (screen: Screen) => void) =>
      edit<Screen>(files, WELCOME_FILE, change)
    const byId = (screen: Screen, id: string) =>
      element(screen, id) as {
        props?: Record<string, unknown>
        children?: unknown[]
      }

    it('merges changes to two elements', () => {
      const ours = welcome(base, (screen) => {
        byId(screen, 'n_start000').props!['label'] = 'Begin'
      })
      const theirs = welcome(base, (screen) => {
        byId(screen, 'n_hello000').children = ['Hello again']
      })
      const result = reconcile(base, ours, theirs)
      expect(result.conflicts).toEqual([])
      expect(result.merged).toEqual([WELCOME_FILE])
      const screen = welcomeOf(read(result))
      expect(element(screen, 'n_start000')['props']).toMatchObject({ label: 'Begin' })
      expect(element(screen, 'n_hello000')['children']).toEqual(['Hello again'])
    })

    it('merges changes to two props of one element', () => {
      const ours = welcome(base, (screen) => {
        byId(screen, 'n_start000').props!['label'] = 'Begin'
      })
      const theirs = welcome(base, (screen) => {
        byId(screen, 'n_start000').props!['size'] = 'lg'
      })
      const result = reconcile(base, ours, theirs)
      expect(result.conflicts).toEqual([])
      expect(element(welcomeOf(read(result)), 'n_start000')['props']).toMatchObject({
        label: 'Begin',
        size: 'lg',
      })
    })

    it('keeps the other side’s change to an element one side moved', () => {
      const ours = welcome(boxed, (screen) => {
        const box = byId(screen, 'n_box00000')
        const start = box.children!.pop()
        ;(screen.root.children as unknown[]).push(start)
      })
      const theirs = welcome(boxed, (screen) => {
        byId(screen, 'n_start000').props!['label'] = 'Go'
      })
      const result = reconcile(boxed, ours, theirs)
      expect(result.conflicts).toEqual([])
      const screen = welcomeOf(read(result))
      expect(childIds(screen.root).at(-1)).toBe('n_start000')
      expect(childIds(element(screen, 'n_box00000'))).toEqual([])
      expect(element(screen, 'n_start000')['props']).toMatchObject({ label: 'Go' })
    })

    it('keeps what each side added to one stack, Studio’s first', () => {
      const add = (id: string, text: string) =>
        welcome(base, (screen) => {
          ;(screen.root.children as unknown[]).push({ id, component: 'Text', children: [text] })
        })
      const result = reconcile(base, add('n_ours0000', 'Ours'), add('n_theirs00', 'Theirs'))
      expect(result.conflicts).toEqual([])
      expect(childIds(welcomeOf(read(result)).root).slice(-2)).toEqual(['n_ours0000', 'n_theirs00'])
    })

    it('merges a change to the screen’s states with a change to an element', () => {
      const ours = welcome(base, (screen) => {
        screen.states![1]!.name = 'Signed out, first visit'
      })
      const theirs = welcome(base, (screen) => {
        byId(screen, 'n_start000').props!['label'] = 'Go'
      })
      const result = reconcile(base, ours, theirs)
      const screen = welcomeOf(read(result))
      expect(screen.states![1]!.name).toBe('Signed out, first visit')
      expect(element(screen, 'n_start000')['props']).toMatchObject({ label: 'Go' })
    })

    it('is a conflict where both changed one prop, naming the element', () => {
      const label = (text: string) =>
        welcome(base, (screen) => {
          byId(screen, 'n_start000').props!['label'] = text
        })
      const result = reconcile(base, label('Begin'), label('Go'))
      expect(result.conflicts.map(({ path, at, elements }) => ({ path, at, elements }))).toEqual([
        { path: WELCOME_FILE, at: ['#n_start000.props.label'], elements: ['n_start000'] },
      ])
      expect(result.files.get(WELCOME_FILE)).toBe(label('Begin').get(WELCOME_FILE))
    })

    it('is a conflict where both changed a list whose items repeat', () => {
      const ours = welcome(base, (screen) => {
        byId(screen, 'n_hello000').children = ['Hi', 'Hi']
      })
      const theirs = welcome(base, (screen) => {
        byId(screen, 'n_hello000').children = ['Hello', 'there']
      })
      expect(reconcile(base, ours, theirs).conflicts[0]?.at).toEqual(['#n_hello000.children'])
    })

    it('is a conflict where one side removed an element the other changed', () => {
      const ours = welcome(base, (screen) => {
        screen.root.children = (screen.root.children as ScreenElement[]).filter(
          (child) => child.id !== 'n_hello000',
        )
      })
      const theirs = welcome(base, (screen) => {
        byId(screen, 'n_hello000').children = ['Hi']
      })
      expect(reconcile(base, ours, theirs).conflicts[0]?.elements).toEqual(['n_hello000'])
    })

    it('is a conflict where each side moved one element into another parent', () => {
      const ours = welcome(boxed, (screen) => {
        const start = byId(screen, 'n_box00000').children!.pop()
        ;(screen.root.children as unknown[]).push(start)
      })
      const theirs = welcome(boxed, (screen) => {
        const start = byId(screen, 'n_box00000').children!.pop()
        byId(screen, 'n_box11111').children!.push(start)
      })
      const result = reconcile(boxed, ours, theirs)
      expect(result.conflicts[0]?.elements).toEqual(['n_start000'])
      expect(result.conflicts[0]?.at).toEqual(['#n_start000'])
    })

    it('takes Studio’s place where both moved an element within one parent', () => {
      const move = (to: 'start' | 'end') =>
        welcome(boxed, (screen) => {
          const start = byId(screen, 'n_box00000').children!.pop()
          const children = screen.root.children as unknown[]
          if (to === 'end') children.push(start)
          else children.unshift(start)
        })
      const result = reconcile(boxed, move('end'), move('start'))
      expect(result.conflicts).toEqual([])
      expect(childIds(welcomeOf(read(result)).root).at(-1)).toBe('n_start000')
    })

    it('is a conflict where one side added into an element the other removed', () => {
      const ours = welcome(boxed, (screen) => {
        byId(screen, 'n_box00000').children!.push({
          id: 'n_inner000',
          component: 'Text',
          children: ['Inside'],
        })
      })
      const theirs = welcome(boxed, (screen) => {
        screen.root.children = (screen.root.children as ScreenElement[]).filter(
          (child) => child.id !== 'n_box00000',
        )
      })
      const result = reconcile(boxed, ours, theirs)
      // The box conflicts, and what only it held is left with no place.
      expect(result.conflicts[0]?.elements).toEqual(['n_box00000', 'n_inner000'])
    })

    it('merges by the whole file where a side wrote elements with no ids', () => {
      const ours = welcome(base, (screen) => {
        screen.purpose = 'Ours.'
      })
      const theirs = welcome(base, (screen) => {
        delete (byId(screen, 'n_hello000') as { id?: string }).id
      })
      const result = reconcile(base, ours, theirs)
      // The root differs on their side only, and the purpose on ours only.
      expect(result.conflicts).toEqual([])
      const merged = JSON.parse(result.files.get(WELCOME_FILE) as string) as Screen
      expect(merged.purpose).toBe('Ours.')
      const both = reconcile(
        base,
        welcome(base, (screen) => {
          byId(screen, 'n_start000').props!['label'] = 'Begin'
        }),
        theirs,
      )
      expect(both.conflicts.map(({ at }) => at)).toEqual([['$.root']])
    })
  })
})

describe('a merge with the person’s answers', () => {
  const base = toFiles(starter())
  const welcome = (files: StoredFiles, change: (screen: Screen) => void) =>
    edit<Screen>(files, WELCOME_FILE, change)
  const byId = (screen: Screen, id: string) =>
    element(screen, id) as { props?: Record<string, unknown>; children?: unknown[] }
  const label = (files: StoredFiles, id: string, text: string) =>
    welcome(files, (screen) => {
      byId(screen, id).props!['label'] = text
    })
  const without = (files: StoredFiles, id: string) =>
    welcome(files, (screen) => {
      const drop = (value: unknown): unknown => {
        if (Array.isArray(value)) {
          return value
            .filter((item) => (item as { id?: string } | null)?.id !== id)
            .map((item) => drop(item))
        }
        if (typeof value === 'object' && value !== null) {
          return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, drop(inner)]))
        }
        return value
      }
      screen.root = drop(screen.root) as Screen['root']
    })
  /** The welcome screen with the start button inside a stack of its own, and an empty stack. */
  const boxed = welcome(base, (screen) => {
    const children = screen.root.children as unknown as Record<string, unknown>[]
    const start = children.splice(2, 1)[0]!
    children.splice(
      2,
      0,
      { id: 'n_box00000', component: 'Stack', children: [start] },
      { id: 'n_box11111', component: 'Stack', children: [] },
    )
  })

  it('takes the chosen side’s value, and keeps every change around it', () => {
    const ours = welcome(label(base, 'n_start000', 'Begin'), (screen) => {
      byId(screen, 'n_hello000').children = ['Hello again']
    })
    const theirs = welcome(label(base, 'n_start000', 'Go'), (screen) => {
      byId(screen, 'n_start000').props!['size'] = 'lg'
    })
    const place = '#n_start000.props.label'
    const taken = reconcile(base, ours, theirs, { [WELCOME_FILE]: { [place]: 'theirs' } })
    expect(taken.conflicts).toEqual([])
    expect(taken.merged).toEqual([WELCOME_FILE])
    const screen = welcomeOf(read(taken))
    expect(element(screen, 'n_start000')['props']).toMatchObject({ label: 'Go', size: 'lg' })
    expect(element(screen, 'n_hello000')['children']).toEqual(['Hello again'])
    const kept = reconcile(base, ours, theirs, { [WELCOME_FILE]: { [place]: 'ours' } })
    expect(element(welcomeOf(read(kept)), 'n_start000')['props']).toMatchObject({
      label: 'Begin',
      size: 'lg',
    })
  })

  it('lists only the places left unanswered', () => {
    const ours = welcome(label(base, 'n_start000', 'Begin'), (screen) => {
      byId(screen, 'n_image000').props!['alt'] = 'Ours'
    })
    const theirs = welcome(label(base, 'n_start000', 'Go'), (screen) => {
      byId(screen, 'n_image000').props!['alt'] = 'Theirs'
    })
    const result = reconcile(base, ours, theirs, {
      [WELCOME_FILE]: { '#n_start000.props.label': 'theirs' },
    })
    expect(result.conflicts.map(({ at, elements }) => ({ at, elements }))).toEqual([
      { at: ['#n_image000.props.alt'], elements: ['n_image000'] },
    ])
    expect(result.files.get(WELCOME_FILE)).toBe(ours.get(WELCOME_FILE))
  })

  it('answers a value in any JSON file, and a list both reordered, with the additions kept', () => {
    const move = (files: StoredFiles, x: number) =>
      edit<{ frames: { x: number }[] }>(files, 'canvas.json', (canvas) => {
        canvas.frames[0]!.x = x
      })
    const note = edit<{ notes: object[] }>(move(base, 20), 'canvas.json', (canvas) => {
      canvas.notes.push({ id: 'nte_second00', x: 0, y: 0, width: 200, text: 'Two', kind: 'label' })
    })
    const result = reconcile(base, move(base, 10), note, {
      'canvas.json': { '$.frames[frm_welcome0].x': 'ours' },
    })
    expect(result.conflicts).toEqual([])
    expect(read(result).canvas.frames[0]).toMatchObject({ x: 10 })
    expect(read(result).canvas.notes.map((item) => item.id)).toEqual([
      'nte_first000',
      'nte_second00',
    ])

    const order = (files: StoredFiles, ids: string[]) =>
      edit<{ frames: { id: string }[] }>(files, 'canvas.json', (canvas) => {
        canvas.frames = ids.map((id) => canvas.frames.find((frame) => frame.id === id)!)
      })
    const added = edit<{ frames: object[] }>(base, 'canvas.json', (canvas) => {
      canvas.frames.push({ id: 'frm_extra000', screen: WELCOME.id, x: 900, y: 0, width: 390 })
    })
    const ours = order(added, ['frm_welcome1', 'frm_extra000', 'frm_welcome0', 'frm_settings'])
    const theirs = order(base, ['frm_settings', 'frm_welcome0', 'frm_welcome1'])
    const ids = (choice: 'ours' | 'theirs') =>
      (
        JSON.parse(
          reconcile(base, ours, theirs, { 'canvas.json': { '$.frames': choice } }).files.get(
            'canvas.json',
          ) as string,
        ) as { frames: { id: string }[] }
      ).frames.map((frame) => frame.id)
    expect(ids('theirs')).toEqual(['frm_settings', 'frm_welcome0', 'frm_welcome1', 'frm_extra000'])
    expect(ids('ours')).toEqual(['frm_welcome1', 'frm_extra000', 'frm_welcome0', 'frm_settings'])
  })

  it('answers a file that does not merge by its content, whole', () => {
    const path = 'assets/images/logo.png'
    const ours = new Map(base).set(path, new Uint8Array([1]))
    const theirs = new Map(base).set(path, new Uint8Array([2]))
    const taken = reconcile(base, ours, theirs, { [path]: { [WHOLE_FILE]: 'theirs' } })
    expect(taken.conflicts).toEqual([])
    expect(taken.files.get(path)).toEqual(new Uint8Array([2]))
    const removed = new Map(base)
    removed.delete('canvas.json')
    const changed = edit<{ notes: { x: number }[] }>(base, 'canvas.json', (canvas) => {
      canvas.notes[0]!.x = 40
    })
    const kept = reconcile(base, removed, changed, { 'canvas.json': { [WHOLE_FILE]: 'theirs' } })
    expect(kept.files.get('canvas.json')).toBe(changed.get('canvas.json'))
    const gone = reconcile(base, removed, changed, { 'canvas.json': { [WHOLE_FILE]: 'ours' } })
    expect(gone.files.has('canvas.json')).toBe(false)
  })

  it('keeps an element one side removed and the other changed, in its place, or lets it go', () => {
    const ours = without(base, 'n_hello000')
    const theirs = welcome(base, (screen) => {
      byId(screen, 'n_hello000').children = ['Hi']
    })
    const keep = reconcile(base, ours, theirs, { [WELCOME_FILE]: { '#n_hello000': 'theirs' } })
    expect(keep.conflicts).toEqual([])
    const kept = welcomeOf(read(keep))
    expect(childIds(kept.root)).toEqual(childIds(welcomeOf(starter()).root))
    expect(element(kept, 'n_hello000')['children']).toEqual(['Hi'])
    const drop = reconcile(base, ours, theirs, { [WELCOME_FILE]: { '#n_hello000': 'ours' } })
    expect(childIds(welcomeOf(read(drop)).root)).not.toContain('n_hello000')
  })

  it('places an element each side moved into another parent where the chosen side has it', () => {
    const ours = welcome(boxed, (screen) => {
      const start = byId(screen, 'n_box00000').children!.pop()
      ;(screen.root.children as unknown[]).push(start)
    })
    const theirs = welcome(boxed, (screen) => {
      const start = byId(screen, 'n_box00000').children!.pop()
      byId(screen, 'n_box11111').children!.push(start)
    })
    const answer = (side: 'ours' | 'theirs') =>
      welcomeOf(read(reconcile(boxed, ours, theirs, { [WELCOME_FILE]: { '#n_start000': side } })))
    expect(childIds(answer('ours').root).at(-1)).toBe('n_start000')
    expect(childIds(element(answer('ours'), 'n_box11111'))).toEqual([])
    expect(childIds(element(answer('theirs'), 'n_box11111'))).toEqual(['n_start000'])
    expect(childIds(answer('theirs').root)).not.toContain('n_start000')
  })

  it('takes an element answered whole with everything inside it, on either side', () => {
    // Studio added a text into the box; the other side removed the box.
    const ours = welcome(boxed, (screen) => {
      byId(screen, 'n_box00000').children!.push({
        id: 'n_inner000',
        component: 'Text',
        children: ['Inside'],
      })
    })
    const theirs = without(boxed, 'n_box00000')
    const answer = (side: 'ours' | 'theirs') =>
      reconcile(boxed, ours, theirs, { [WELCOME_FILE]: { '#n_box00000': side } })
    expect(answer('ours').conflicts).toEqual([])
    expect(childIds(element(welcomeOf(read(answer('ours'))), 'n_box00000'))).toEqual([
      'n_start000',
      'n_inner000',
    ])
    // The canvas's arrow from the button is the project's to answer, so the screen is read alone.
    const gone = answer('theirs')
    expect(gone.conflicts).toEqual([])
    expect(gone.files.get(WELCOME_FILE)).toBe(theirs.get(WELCOME_FILE))

    // Studio removed the box with the button in it; the other side changed the button.
    const removed = without(boxed, 'n_box00000')
    const relabelled = label(boxed, 'n_start000', 'Go')
    const conflict = reconcile(boxed, removed, relabelled)
    expect(conflict.conflicts[0]?.at).toEqual(['#n_start000'])
    const back = reconcile(boxed, removed, relabelled, {
      [WELCOME_FILE]: { '#n_box00000': 'theirs', '#n_start000': 'theirs' },
    })
    expect(back.conflicts).toEqual([])
    const restored = welcomeOf(read(back))
    expect(childIds(element(restored, 'n_box00000'))).toEqual(['n_start000'])
    expect(element(restored, 'n_start000')['props']).toMatchObject({ label: 'Go' })
  })
})

describe('a place a conflict names', () => {
  const files = toFiles(starter())

  it('reads a value from the top of a file, an item of a list and an element by its id', () => {
    expect(valueAt(files.get('project.json'), '$.name')).toBe(starter().manifest.name)
    expect(valueAt(files.get('canvas.json'), '$.frames[frm_welcome0].x')).toBe(
      starter().canvas.frames[0]!.x,
    )
    expect(valueAt(files.get('project.json'), `$.screens[${WELCOME.id}]`)).toBe(WELCOME.id)
    expect(valueAt(files.get(WELCOME_FILE), '#n_start000.props.label')).toBe(
      (element(WELCOME, 'n_start000')['props'] as { label: string }).label,
    )
    expect(valueAt(files.get(WELCOME_FILE), '#n_start000')).toMatchObject({ id: 'n_start000' })
  })

  it('is nothing where the file, the place or the value is not there', () => {
    expect(valueAt(null, '$.name')).toBeUndefined()
    expect(valueAt('{ "name": ', '$.name')).toBeUndefined()
    expect(valueAt(files.get('project.json'), '$.missing.deeper')).toBeUndefined()
    expect(valueAt(files.get(WELCOME_FILE), '#n_nothere0.props')).toBeUndefined()
    expect(valueAt(files.get('project.json'), 'name')).toBeUndefined()
    expect(valueAt(files.get('project.json'), '$..name')).toBeUndefined()
  })
})

describe('a project and its history, as a store holds them', () => {
  const ctx = { registry }

  /** The starter with a few steps of history, each recorded in the log. */
  function worked(): { project: Project; log: Log; history: History } {
    let project = starter()
    let history = createHistory()
    let log = startLog(project)
    const steps: [string, Operation[]][] = [
      ['Rename the project', [{ type: 'project.rename', name: 'Relay two' }]],
      ['Move the note', [{ type: 'note.set', id: 'nte_first000', field: 'x', value: 120 }]],
      [
        'Label the button',
        [
          {
            type: 'element.setProp',
            screen: WELCOME.id,
            id: 'n_start000',
            name: 'label',
            value: 'Begin',
          },
        ],
      ],
    ]
    for (const [label, ops] of steps) {
      const result = perform(project, history, ops, { label }, ctx)
      if (!result.ok) throw new Error(JSON.stringify(result.faults, null, 2))
      project = result.project
      history = result.history
      log = record(log, result.entry, project)
    }
    log = nameVersion(log, 'Before the review', project).log
    return { project, log, history }
  }

  it('writes the history beside the project, with its .gitignore', () => {
    const { project, log } = worked()
    const files = toStore(project, log)
    expect(files.get('history/.gitignore')).toBe('*\n')
    for (const path of files.keys()) expect(isStorePath(path), path).toBe(true)
    expect([...files.keys()].filter(isHistoryPath).sort()).toEqual([...toLog(log).keys()].sort())
    expect([...toStore(project).keys()].some(isHistoryPath)).toBe(false)
  })

  it('reads back the same project and the same log', () => {
    const { project, log } = worked()
    const read = fromStore(toStore(project, log), registry)
    if ('faults' in read) throw new Error(JSON.stringify(read.faults, null, 2))
    expect(read.historyFaults).toEqual([])
    expect(sameContent(read.project, project)).toBe(true)
    expect(diffFiles(toLog(read.log), toLog(log))).toEqual({ added: [], changed: [], removed: [] })
    expect(read.log.versions.map((version) => version.name)).toEqual(['Before the review'])
  })

  it('starts a log for a project with no history', () => {
    const read = fromStore(toStore(starter()), registry)
    if ('faults' in read) throw new Error(JSON.stringify(read.faults, null, 2))
    expect(read.log.entries).toEqual([])
    expect(read.log.snapshots).toHaveLength(1)
    // A history folder that holds only its .gitignore is no history either.
    const ignored = new Map(toStore(starter())).set('history/.gitignore', '*\n')
    const again = fromStore(ignored, registry)
    expect('faults' in again ? again.faults : again.historyFaults).toEqual([])
  })

  it('gives the project’s faults when the project does not read', () => {
    const { project, log } = worked()
    const files = toStore(project, log)
    files.set('project.json', '{')
    const read = fromStore(files, registry)
    expect('faults' in read && read.faults[0]?.file).toBe('project.json')
  })

  it('opens the project with a new log when the history does not read', () => {
    const { project, log } = worked()
    const broken = toStore(project, log)
    broken.set('history/versions.json', 'not json')
    const read = fromStore(broken, registry)
    if ('faults' in read) throw new Error(JSON.stringify(read.faults, null, 2))
    expect(read.historyFaults).toEqual([{ path: 'history/versions.json', message: 'is not JSON' }])
    expect(read.log.entries).toEqual([])
    expect(sameContent(read.project, project)).toBe(true)
    const bytes = toStore(project, log).set('history/log/1.json', new Uint8Array([0xff, 0xfe]))
    const unreadable = fromStore(bytes, registry)
    expect('faults' in unreadable ? [] : unreadable.historyFaults).toEqual([
      { file: 'history/log/1.json', path: '$', message: 'the file is not UTF-8 text' },
    ])
  })

  it('records a change made outside Studio as one more step, so the log leads to the project', () => {
    const { project, log } = worked()
    const files = toStore(project, log)
    // An agent edits the welcome screen while Studio is closed.
    const edited = edit<Screen>(files, WELCOME_FILE, (screen) => {
      ;(element(screen, 'n_hello000') as { children: string[] }).children = ['Hello, agent']
    })
    const read = fromStore(edited, registry)
    if ('faults' in read) throw new Error(JSON.stringify(read.faults, null, 2))
    expect(read.historyFaults).toEqual([])
    expect(read.log.entries.at(-1)?.label).toBe(OUTSIDE_CHANGES)
    expect(head(read.log)).toBe(head(log) + 1)
    const latest = projectAt(read.log, head(read.log), ctx)
    expect(latest.ok && sameContent(latest.project, read.project)).toBe(true)
    // The step undoes: its inverse gives back the project the log held.
    const before = projectAt(read.log, head(log), ctx)
    expect(before.ok && sameContent(before.project, project)).toBe(true)
  })

  it('leaves a log that leads to the project as it is', () => {
    const { project, log } = worked()
    const caught = catchUp(log, project, ctx)
    expect(caught.ok && caught.log).toBe(log)
    expect(caught.ok && caught.entry).toBeUndefined()
  })

  it('starts again when the log cannot reach the project', () => {
    const { project, log } = worked()
    // A log whose only snapshot is gone after its entries begin cannot replay them.
    const cut: Log = { ...log, snapshots: [], versions: [] }
    const caught = catchUp(cut, project, ctx)
    expect(caught.ok).toBe(false)
  })
})
