import { NO_TEST_FOLDER } from '@polymorph/conformance/engines'
import {
  assetFile,
  createHistory,
  diffFiles,
  fromStore,
  nameVersion,
  perform,
  PROJECT_FORMAT,
  record,
  redo,
  sameContent,
  saver,
  SCREEN_FORMAT,
  startLog,
  toBase64,
  toFiles,
  toLog,
  toStore,
  undo,
  type Block,
  type History,
  type HistoryResult,
  type Log,
  type OpContext,
  type Operation,
  type Palette,
  type Project,
  type Screen,
  type Stored,
  type System,
} from '@polymorph/project'
import type { ScreenSpec } from '@polymorph/spec/schema'
import { afterAll, afterEach, describe, expect, it } from 'vitest'

import umber from '../../../../design/palettes/umber.json'
import neutral from '../../../../design/palettes/neutral.json'
import settings from '../../../../design/screens/settings.json'
import journal from '../../../../design/systems/journal.json'
import plain from '../../../../design/systems/plain.json'
import { REGISTRY } from '../registry'
import { startStudioEngine, type EmitOptions, type EmitTarget } from './engine/client'
import { openAutosave, type Autosave } from './storage/autosave'
import { fileStore } from './storage/file'
import { folderStore } from './storage/folder'

/**
 * The foundation of Studio, end to end, in a real browser: a project built only through
 * operations, undone and redone; saved to a folder, to one project file and to the browser's own
 * copy, and reopened from each as the same project with the same history; a project in the format
 * before this one opened, upgraded and saved in this one; and every screen emitted for every web
 * framework and both phones by Studio's engine worker.
 */

const ctx: OpContext = { registry: REGISTRY }

/** A PNG's signature and header, which is what the checker reads of an image. */
const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
])

/** The project a new one starts from: a name and the pairing it will wear, and nothing else. */
const EMPTY: Project = {
  manifest: {
    format: PROJECT_FORMAT,
    polymorph: '1.0.30',
    name: 'Fernlight',
    main: { system: 'plain', palette: 'neutral' },
    screens: [],
    blocks: [],
  },
  systems: {},
  palettes: {},
  screens: {},
  blocks: {},
  assets: {},
  files: {},
  canvas: { frames: [], groups: [], arrows: [], notes: [] },
  comments: [],
}

const FOOTER: Block = {
  id: 'blk_footer00',
  name: 'Help footer',
  purpose: 'Where to write for help.',
  root: { id: 'n_footer00', component: 'Text', children: ['Need help? Write to us.'] },
}

const WELCOME: Screen = {
  spec: SCREEN_FORMAT,
  id: 'scr_welcome0',
  name: 'WelcomeView',
  purpose: 'Greets a person and starts them off.',
  inputs: [
    { name: 'signedIn', type: 'boolean' },
    { name: 'onStart', type: '() => void' },
  ],
  states: [
    { id: 'st_signedin', name: 'Signed in', data: { signedIn: true } },
    { id: 'st_signedot', name: 'Signed out', data: { signedIn: false } },
  ],
  root: {
    id: 'n_wstack00',
    component: 'Stack',
    children: [
      {
        id: 'n_wlogo000',
        component: 'Image',
        props: { alt: 'Fernlight', src: { $asset: 'ast_logo0000' } },
      },
      { id: 'n_wtitle00', component: 'Heading', children: ['Fernlight'] },
      { id: 'n_wback000', component: 'Text', children: ['Welcome back'], states: ['st_signedin'] },
      {
        id: 'n_wstart00',
        component: 'Button',
        props: { label: 'Start', onClick: { $: 'onStart' } },
      },
      { $block: 'blk_footer00', id: 'n_wfoot000' },
    ],
  },
}

const PLANTS: Screen = {
  spec: SCREEN_FORMAT,
  id: 'scr_plants00',
  name: 'PlantsView',
  purpose: 'The plants a person looks after, or a word that there are none yet.',
  theme: { system: 'journal', palette: 'umber' },
  inputs: [
    { name: 'title', type: 'string' },
    { name: 'onAdd', type: '() => void' },
  ],
  states: [
    { id: 'st_morning0', name: 'Morning', data: { title: 'Good morning' } },
    { id: 'st_empty000', name: 'Empty', data: { title: 'No plants yet' } },
  ],
  root: {
    id: 'n_pstack00',
    component: 'Stack',
    children: [
      { id: 'n_ptitle00', component: 'Heading', children: [{ $: 'title' }] },
      {
        id: 'n_pempty00',
        component: 'EmptyState',
        states: ['st_empty000'],
        props: { title: 'Nothing to water' },
      },
      {
        id: 'n_padd0000',
        component: 'Button',
        props: { label: 'Add a plant', onClick: { $: 'onAdd' } },
      },
      { $block: 'blk_footer00', id: 'n_pfoot000' },
    ],
  },
}

const SETTINGS: Screen = {
  spec: SCREEN_FORMAT,
  id: 'scr_settings',
  name: 'SettingsView',
  purpose: 'Where a person turns reminders on or off.',
  inputs: [
    { name: 'reminders', type: 'boolean' },
    { name: 'onDone', type: '() => void' },
  ],
  states: [
    { id: 'st_remindon', name: 'Reminders on', data: { reminders: true } },
    { id: 'st_remindof', name: 'Reminders off', data: { reminders: false } },
  ],
  root: {
    id: 'n_sstack00',
    component: 'Stack',
    children: [
      { id: 'n_stitle00', component: 'Heading', children: ['Settings'] },
      {
        id: 'n_soff0000',
        component: 'Text',
        children: ['Reminders are off.'],
        states: ['st_remindof'],
      },
      { id: 'n_sdone000', component: 'Button', props: { label: 'Done', onClick: { $: 'onDone' } } },
    ],
  },
}

/** A designer's session: the project, its undo history and its log, changed only by operations. */
function session() {
  let project = EMPTY
  let history: History = createHistory()
  let log: Log = startLog(EMPTY)
  const take = (result: HistoryResult, what: string) => {
    if (!result.ok) throw new Error(`${what}: ${JSON.stringify(result.faults, null, 2)}`)
    project = result.project
    history = result.history
    log = record(log, result.entry, project)
  }
  return {
    get project() {
      return project
    },
    get history() {
      return history
    },
    get log() {
      return log
    },
    step(label: string, ops: Operation[]) {
      take(perform(project, history, ops, { label }, ctx), label)
    },
    undo() {
      take(undo(project, history, ctx), 'undo')
    },
    redo() {
      take(redo(project, history, ctx), 'redo')
    },
    name(version: string) {
      log = nameVersion(log, version, project).log
    },
  }
}

/** Builds the project, step by step, as a designer would. */
function build() {
  const work = session()
  work.step('Start from the plain system', [
    { type: 'system.add', system: plain as System },
    { type: 'palette.add', palette: neutral as Palette },
  ])
  work.step('Add the journal system', [
    { type: 'system.add', system: journal as System },
    { type: 'palette.add', palette: umber as Palette },
  ])
  work.step('Add the logo', [
    {
      type: 'asset.add',
      asset: { id: 'ast_logo0000', kind: 'image', name: 'Logo', file: 'logo.png' },
      data: toBase64(PNG),
    },
  ])
  work.step('Save the help footer as a block', [{ type: 'block.add', block: FOOTER }])
  work.step('Add the welcome screen', [{ type: 'screen.add', screen: WELCOME }])
  work.step('Add the plants screen', [{ type: 'screen.add', screen: PLANTS }])
  work.step('Add the settings screen', [{ type: 'screen.add', screen: SETTINGS }])
  work.step('Lay out the screens', [
    {
      type: 'frame.add',
      frame: { id: 'frm_welcome0', screen: WELCOME.id, x: 0, y: 0, width: 390, height: 844 },
    },
    {
      type: 'frame.add',
      frame: {
        id: 'frm_welcome1',
        screen: WELCOME.id,
        x: 440,
        y: 0,
        width: 390,
        height: 844,
        state: 'st_signedot',
        mode: 'dark',
      },
    },
    {
      type: 'frame.add',
      frame: { id: 'frm_plants00', screen: PLANTS.id, x: 880, y: 0, width: 390, height: 844 },
    },
    {
      type: 'frame.add',
      frame: {
        id: 'frm_setting0',
        screen: SETTINGS.id,
        x: 1320,
        y: 0,
        width: 1280,
        height: 800,
        theme: { system: 'journal', palette: 'umber' },
      },
    },
    {
      type: 'group.add',
      group: { id: 'grp_welcome0', name: 'Welcome', frames: ['frm_welcome0', 'frm_welcome1'] },
    },
  ])
  work.step('Link start to the plants', [
    {
      type: 'arrow.add',
      arrow: {
        id: 'arw_start000',
        from: { screen: WELCOME.id, element: 'n_wstart00' },
        to: { screen: PLANTS.id, state: 'st_empty000' },
      },
    },
  ])
  work.step('Add a note', [
    {
      type: 'note.add',
      note: { id: 'nte_first000', x: 0, y: 900, width: 320, text: 'First run only.', kind: 'note' },
    },
  ])
  work.step('Comment on the start button', [
    {
      type: 'thread.add',
      thread: {
        id: 'thr_start000',
        on: { screen: WELCOME.id, element: 'n_wstart00' },
        resolved: false,
        comments: [
          { id: 'cmt_start000', author: 'Ada', at: '2026-12-20T10:00:00.000Z', text: 'Bigger?' },
        ],
      },
    },
  ])
  work.step('Call the start button Begin', [
    {
      type: 'element.setProp',
      screen: WELCOME.id,
      id: 'n_wstart00',
      name: 'label',
      value: 'Begin',
    },
  ])
  work.step('Add a line under the title', [
    {
      type: 'element.insert',
      screen: WELCOME.id,
      parent: 'n_wstack00',
      index: 2,
      node: { id: 'n_wline000', component: 'Text', children: ['Your plants missed you.'] },
    },
  ])
  return work
}

const nothing = { added: [], changed: [], removed: [] }

/** Holds that a project read back from a store is the one saved, with the same history. */
function expectSame(read: Stored | { faults: unknown[] }, project: Project, log: Log) {
  if ('faults' in read) throw new Error(JSON.stringify(read.faults, null, 2))
  expect(read.historyFaults).toEqual([])
  expect(sameContent(read.project, project)).toBe(true)
  expect(diffFiles(toFiles(read.project), toFiles(project))).toEqual(nothing)
  expect(diffFiles(toLog(read.log), toLog(log))).toEqual(nothing)
}

const folders: string[] = []
const databases: { name: string; autosave: Autosave }[] = []

async function scratch(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory()
  const name = `studio-foundation-${crypto.randomUUID()}`
  folders.push(name)
  return root.getDirectoryHandle(name, { create: true })
}

afterEach(async () => {
  const all = databases.splice(0)
  for (const { autosave } of all) autosave.close()
  for (const name of new Set(all.map((entry) => entry.name))) {
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase(name)
      request.addEventListener('success', resolve)
      request.addEventListener('error', resolve)
    })
  }
  // A test that made no folder does not reach the private file system (`NO_TEST_FOLDER`).
  if (folders.length > 0) {
    const root = await navigator.storage.getDirectory()
    for (const name of folders.splice(0)) await root.removeEntry(name, { recursive: true })
  }
})

describe('a project built through operations', () => {
  it('holds two systems, three screens with states, a block, an asset and the canvas', () => {
    const { project } = build()
    expect(Object.keys(project.systems).sort()).toEqual(['journal', 'plain'])
    expect(project.manifest.screens).toEqual([WELCOME.id, PLANTS.id, SETTINGS.id])
    for (const id of project.manifest.screens) {
      expect(project.screens[id]?.states?.length).toBe(2)
    }
    expect(project.manifest.blocks).toEqual([FOOTER.id])
    expect(project.files['ast_logo0000']).toEqual(PNG)
    expect(project.canvas.frames).toHaveLength(4)
    expect(project.canvas.arrows).toHaveLength(1)
    expect(project.canvas.notes).toHaveLength(1)
    expect(project.comments[0]?.comments).toHaveLength(1)
  })

  it('undoes and redoes its steps, each back to the project it was', () => {
    const work = build()
    const done = work.project
    const steps = work.history.past.map((entry) => entry.label)
    expect(steps).toHaveLength(13)
    work.undo()
    work.undo()
    expect(work.history.past).toHaveLength(11)
    expect(work.history.future.map((entry) => entry.label)).toEqual([
      'Call the start button Begin',
      'Add a line under the title',
    ])
    const undone = work.project
    expect(sameContent(undone, done)).toBe(false)
    expect(JSON.stringify(undone.screens[WELCOME.id])).toContain('"Start"')
    work.redo()
    work.redo()
    expect(sameContent(work.project, done)).toBe(true)
    // The log keeps every step, the undos and redos with them.
    expect(work.log.entries.map((entry) => entry.label).slice(-4)).toEqual([
      'Undo Add a line under the title',
      'Undo Call the start button Begin',
      'Redo Call the start button Begin',
      'Redo Add a line under the title',
    ])
  })
})

describe('a project saved and reopened', () => {
  /** The built project with a named version, as a store holds it. */
  function saved() {
    const work = build()
    work.name('First draft')
    return { work, project: work.project, log: work.log, files: toStore(work.project, work.log) }
  }

  it.skipIf(NO_TEST_FOLDER)(
    'reopens from a folder as the same project and history, and saves only what changed',
    async () => {
      const { work, project, log, files } = saved()
      const folder = await scratch()
      const save = saver(folderStore(folder))
      await save.save(files)
      const read = fromStore(await folderStore(folder).read(), REGISTRY)
      expectSame(read, project, log)
      expect('faults' in read ? [] : read.log.versions.map((version) => version.name)).toEqual([
        'First draft',
      ])

      // One more step writes the manifest and the log's chunk, and nothing else.
      work.step('Rename the project', [{ type: 'project.rename', name: 'Fernlight garden' }])
      expect(await save.save(toStore(work.project, work.log))).toEqual({
        added: [],
        changed: ['history/log/1.json', 'project.json'],
        removed: [],
      })
      expectSame(fromStore(await folderStore(folder).read(), REGISTRY), work.project, work.log)
    },
  )

  it('reopens from one project file as the same project and history', async () => {
    const { project, log, files } = saved()
    const downloads: File[] = []
    await fileStore(null, {
      download: (name, blob) => downloads.push(new File([blob], name)),
    }).write(files)
    expect(downloads.map((file) => file.name)).toEqual(['Fernlight.polymorph'])
    expectSame(fromStore(await fileStore(downloads[0] as File).read(), REGISTRY), project, log)
  })

  it('reopens from the browser’s own copy as the same project and history', async () => {
    const { project, log, files } = saved()
    const name = `studio-foundation-${crypto.randomUUID()}`
    const autosave = await openAutosave(name)
    databases.push({ name, autosave })
    await autosave.store('fernlight', { delay: 0 }).write(files)
    const later = await openAutosave(name)
    databases.push({ name, autosave: later })
    expect((await later.projects()).map((entry) => entry.name)).toEqual(['Fernlight'])
    expectSame(fromStore(await later.store('fernlight').read(), REGISTRY), project, log)
  })
})

describe('a project in the format before this one', () => {
  const text = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

  /** A folder as format 0 wrote it: no ids, screens listed by name, frames naming their screen. */
  const VERSION_0 = new Map<string, string>([
    [
      'project.json',
      text({
        format: 'polymorph-project/0',
        polymorph: '1.0.30',
        name: 'Relay',
        main: { system: 'plain', palette: 'neutral' },
        screens: { WelcomeView: 'screens/welcome.json', SettingsView: 'screens/settings.json' },
      }),
    ],
    ['systems/plain.json', text(plain)],
    ['palettes/neutral.json', text(neutral)],
    [
      'screens/welcome.json',
      text({
        spec: 'polymorph-screen/1',
        name: 'WelcomeView',
        purpose: 'Greets a person and starts them off.',
        inputs: [{ name: 'onStart', type: '() => void' }],
        root: {
          component: 'Stack',
          children: [
            { component: 'Text', children: ['Welcome'] },
            { component: 'Button', props: { label: 'Start', onClick: { $: 'onStart' } } },
          ],
        },
      }),
    ],
    ['screens/settings.json', text(settings)],
    [
      'canvas.json',
      text({
        frames: [
          { screen: 'WelcomeView', x: 0, y: 0, width: 390, height: 844 },
          { screen: 'SettingsView', x: 440, y: 0, width: 390, height: 844 },
        ],
        notes: [{ x: 0, y: -80, width: 240, text: 'First run', kind: 'note' }],
      }),
    ],
  ])

  it.skipIf(NO_TEST_FOLDER)('opens upgraded, with ids, and is saved in this format', async () => {
    const folder = await scratch()
    await folderStore(folder).write(VERSION_0)
    const store = folderStore(folder)
    const files = await store.read()
    const read = fromStore(files, REGISTRY)
    if ('faults' in read) throw new Error(JSON.stringify(read.faults, null, 2))
    expect(read.project.manifest.format).toBe(PROJECT_FORMAT)
    expect(read.project.manifest.screens).toHaveLength(2)
    expect(read.project.canvas.frames.map((frame) => frame.screen)).toEqual(
      read.project.manifest.screens,
    )
    expect(read.project.screens[read.project.manifest.screens[0] as string]?.root.id).toMatch(
      /^n_[a-z0-9]{8}$/,
    )

    const written = await saver(store, files).save(toStore(read.project, read.log))
    expect(written.removed).toEqual(['screens/settings.json', 'screens/welcome.json'])
    expect(written.added).toContain('screens/welcome-view.json')
    expect(written.added).toContain('history/.gitignore')
    const again = fromStore(await folderStore(folder).read(), REGISTRY)
    expectSame(again, read.project, read.log)
    const manifest = JSON.parse(
      await (await folder.getFileHandle('project.json')).getFile().then((file) => file.text()),
    ) as { format: string }
    expect(manifest.format).toBe(PROJECT_FORMAT)
  })
})

describe('every screen, emitted', () => {
  const engine = startStudioEngine(REGISTRY)
  afterAll(() => engine.close())

  const TARGETS: Record<Exclude<EmitTarget, 'elements'>, string> = {
    react: '@polymorph/react-ui',
    vue: '@polymorph/vue-ui',
    svelte: '@polymorph/svelte-ui',
    solid: '@polymorph/solid-ui',
    angular: '@polymorph/angular-ui',
    ios: 'import PolymorphUI',
    android: 'import dev.polymorph.ui',
  }

  it('for every web framework and both phones, with the project’s blocks and assets', async () => {
    const { project } = build()
    const assets = Object.fromEntries(
      Object.values(project.assets).map((asset) => [asset.id, assetFile(asset)]),
    )
    // The project's types and the spec's describe the same JSON: a project's `ScreenValue` names the
    // value forms the spec's `SpecValue` holds, so a block is handed over as the spec reads it.
    const options: EmitOptions = {
      blocks: project.blocks as unknown as EmitOptions['blocks'],
      assets,
    }
    for (const id of project.manifest.screens) {
      const screen = project.screens[id] as Screen
      const spec = screen as unknown as ScreenSpec
      for (const [target, source] of Object.entries(TARGETS)) {
        const code = await engine.emit(spec, target as EmitTarget, options)
        expect(code, `${screen.name} for ${target}`).toContain('Emitted from a screen spec')
        expect(code, `${screen.name} for ${target}`).toContain(source)
        if (screen.root.children?.some((child) => '$block' in (child as object))) {
          expect(code, `${screen.name} for ${target}`).toContain('Need help? Write to us.')
        }
      }
      await expect(engine.emit(spec, 'elements', options)).rejects.toMatchObject({
        name: 'UnemittedFrameworkError',
      })
    }
    const welcome = await engine.emit(
      project.screens[WELCOME.id] as unknown as ScreenSpec,
      'react',
      options,
    )
    expect(welcome).toContain('assets/images/logo.png')
    expect(welcome).toContain('export const WelcomeViewStates')
    const plants = await engine.emit(
      project.screens[PLANTS.id] as unknown as ScreenSpec,
      'ios',
      options,
    )
    expect(plants).toContain('`journal`')
  }, 300_000)
})
