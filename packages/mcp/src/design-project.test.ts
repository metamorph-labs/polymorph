import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'

import { main, type Cli } from '@polymorph/cli'
import { toFiles, type Project } from '@polymorph/project'
import { afterAll, describe, expect, it } from 'vitest'

// The project core's own test project, by path: its fixture is not part of the package.
import { registry, ROOT, starter, version0 } from '../../project/src/project.fixture'
import { checkProjectFolder, ProjectFolderError } from './design-project'
import { toolCaller } from './oneshot'
import { newProject, RefusedWriteError } from './write'

/**
 * `check_project` and `new_project`, and the two verbs that ask them.
 *
 * A design project is checked by the project core (`packages/project`), whose own tests hold
 * every fault it names. These tests hold what the tools add: which files of a folder are read,
 * where each fault is shown, the ids a folder's parts take and keep, the notes on what Studio
 * changes when it saves, and that `new_project` writes a project the check passes, or nothing.
 */

const temporaries: string[] = []
afterAll(() => {
  for (const path of temporaries) rmSync(path, { recursive: true, force: true })
})

/** A repository to work in: a `package.json`, unless `marker` says otherwise. */
function repository(marker: 'package.json' | '.git' | null = 'package.json'): string {
  const root = mkdtempSync(resolve(tmpdir(), 'polymorph-design-project-'))
  temporaries.push(root)
  if (marker === 'package.json') writeFileSync(resolve(root, marker), '{"name":"scratch"}\n')
  if (marker === '.git') mkdirSync(resolve(root, marker))
  return root
}

/** Writes files into a folder of the repository. */
function put(root: string, folder: string, files: Iterable<[string, string | Uint8Array]>): void {
  for (const [path, content] of files) {
    const full = resolve(root, folder, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
}

/** The JSON of a file in the repository. */
const json = <T = Record<string, unknown>>(root: string, path: string): T =>
  JSON.parse(readFileSync(resolve(root, path), 'utf8')) as T

const write = (root: string, path: string, value: unknown) =>
  writeFileSync(resolve(root, path), `${JSON.stringify(value, null, 2)}\n`)

/** The starter project with its first comment thread pinned to `n_hello000`, which nothing else names. */
function pinnedToHello(): Project {
  const project = starter()
  const [thread] = project.comments
  if (thread !== undefined) thread.on = { screen: 'scr_welcome0', element: 'n_hello000' }
  return project
}

/** Every element and placement of a tree, with its `id` taken off. */
function withoutIds(node: unknown): void {
  if (Array.isArray(node)) node.forEach(withoutIds)
  else if (typeof node === 'object' && node !== null) {
    const record = node as Record<string, unknown>
    if ('component' in record || '$block' in record) delete record['id']
    Object.values(record).forEach(withoutIds)
  }
}

const context = (root: string | undefined) => ({
  registry,
  root: ROOT,
  ...(root === undefined ? {} : { project: root }),
})

describe('check_project', () => {
  it('passes a lawful folder, and says what it holds', () => {
    const root = repository()
    put(root, 'design', toFiles(starter()))
    expect(checkProjectFolder(context(root), { path: 'design' })).toEqual({
      ok: true,
      folder: 'design',
      previous: null,
      holds: {
        screens: 2,
        blocks: 1,
        systems: 1,
        palettes: 1,
        assets: 2,
        frames: 3,
        threads: 2,
      },
      faults: [],
      warnings: [],
      ids: [],
      notes: [],
    })
  })

  it('names each fault by its file in the folder, its JSON path and its element', () => {
    const root = repository()
    put(root, 'design', toFiles(starter()))
    const screen = json<{ root: { children: { props?: Record<string, unknown> }[] } }>(
      root,
      'design/screens/welcome-view.json',
    )
    const start = screen.root.children[2]
    if (start !== undefined) start.props = { ...start.props, variant: 'loud' }
    write(root, 'design/screens/welcome-view.json', screen)

    const answer = checkProjectFolder(context(root), { path: 'design' })
    expect(answer.ok).toBe(false)
    expect(answer.holds).toBeNull()
    expect(answer.faults).toEqual([
      expect.objectContaining({
        file: 'design/screens/welcome-view.json',
        path: '$.root.children[2].props.variant',
        id: 'n_start000',
      }),
    ])
  })

  it('names no id the folder does not hold, because the one it was given changes on each read', () => {
    const root = repository()
    put(root, 'design', toFiles(starter()))
    write(root, 'design/screens/broken-view.json', {
      spec: 'polymorph-screen/1',
      name: 'BrokenView',
      purpose: 'A wrong tone.',
      inputs: [],
      root: { component: 'Badge', props: { tone: 'loud' }, children: ['New'] },
    })
    const [fault] = checkProjectFolder(context(root), { path: 'design' }).faults
    expect(fault).toMatchObject({
      file: 'design/screens/broken-view.json',
      path: '$.root.props.tone',
    })
    expect(fault).not.toHaveProperty('id')
  })

  it('reads only the files of the layout, and follows no link', () => {
    const root = repository()
    put(root, 'design', toFiles(starter()))
    const outside = resolve(root, 'elsewhere.json')
    writeFileSync(outside, 'not JSON')
    put(root, 'design', [
      ['README.md', '# Relay'],
      ['notes.json', 'not JSON'],
      ['screens/drafts/next.json', 'not JSON'],
      ['screens/sketch.txt', 'not JSON'],
      ['history/.gitignore', '*\n'],
    ])
    symlinkSync(outside, resolve(root, 'design/systems/linked.json'))
    const answer = checkProjectFolder(context(root), { path: 'design' })
    expect(answer.faults).toEqual([])
    expect(answer.holds?.systems).toBe(1)

    // A folder of the layout that is a link is not read: its file would be a fault.
    newProject(context(root), { path: 'linked' })
    put(root, 'elsewhere', [['screens/broken.json', 'not JSON']])
    symlinkSync(resolve(root, 'elsewhere/screens'), resolve(root, 'linked/screens'))
    expect(checkProjectFolder(context(root), { path: 'linked' }).ok).toBe(true)
    expect(checkProjectFolder(context(root), { path: 'elsewhere' }).faults).toContainEqual(
      expect.objectContaining({ file: 'elsewhere/screens/broken.json' }),
    )
  })

  it('lists the parts with no id, and the ids they keep from `previous`', () => {
    const root = repository()
    put(root, 'before', toFiles(starter()))
    cpSync(resolve(root, 'before'), resolve(root, 'after'), { recursive: true })
    const screen = json(root, 'after/screens/welcome-view.json')
    withoutIds(screen['root'])
    write(root, 'after/screens/welcome-view.json', screen)

    // With no version before, the elements take new ids, so the arrow from the start button
    // names an element the screen no longer holds.
    const alone = checkProjectFolder(context(root), { path: 'after' })
    expect(alone.faults).toEqual([
      expect.objectContaining({ file: 'after/canvas.json', path: '$.arrows[0].from.element' }),
    ])

    const matched = checkProjectFolder(context(root), { path: 'after', previous: 'before' })
    expect(matched.ok).toBe(true)
    expect(matched.previous).toBe('before')
    expect(matched.ids).toEqual([
      { file: 'after/screens/welcome-view.json', kept: 5, new: 0, paths: [] },
    ])
  })

  it('lists the path of each new part of a file that holds ids, and none of a new file', () => {
    const root = repository()
    put(root, 'design', toFiles(starter()))
    const screen = json<{ root: { children: unknown[] } }>(root, 'design/screens/welcome-view.json')
    screen.root.children.push({ component: 'Text', children: ['Added'] })
    write(root, 'design/screens/welcome-view.json', screen)
    write(root, 'design/screens/new-view.json', {
      spec: 'polymorph-screen/1',
      name: 'NewView',
      purpose: 'Added by an agent.',
      inputs: [],
      root: { component: 'Stack', children: [{ component: 'Text', children: ['New'] }] },
    })

    const answer = checkProjectFolder(context(root), { path: 'design' })
    expect(answer.ok).toBe(true)
    expect(answer.ids).toEqual([
      { file: 'design/screens/welcome-view.json', kept: 0, new: 1, paths: ['$.root.children[4]'] },
      { file: 'design/screens/new-view.json', kept: 0, new: 3, paths: [] },
    ])
    expect(answer.notes).toEqual([
      'design/project.json does not list design/screens/new-view.json in `screens`: it is read ' +
        'at the end of the list, and Studio lists it there when it saves',
    ])
  })

  it('reads an older format, and names the folder’s own files and what Studio changes', () => {
    const root = repository()
    put(root, 'old', version0())
    const answer = checkProjectFolder(context(root), { path: 'old' })
    expect(answer.ok).toBe(true)
    expect(answer.ids.map((given) => given.file)).toEqual([
      'old/screens/welcome.json',
      'old/screens/settings.json',
    ])
    expect(answer.notes).toEqual([
      'old/project.json is in the format `polymorph-project/0`: it is read as ' +
        '`polymorph-project/1`, and Studio writes it in that format when it saves',
      'old/screens/settings.json holds the screen `SettingsView`, whose file is ' +
        'old/screens/settings-view.json: Studio writes it there when it saves',
      'old/screens/welcome.json holds the screen `WelcomeView`, whose file is ' +
        'old/screens/welcome-view.json: Studio writes it there when it saves',
    ])
  })

  it('warns of a comment thread whose element is gone, and passes the folder', () => {
    const root = repository()
    put(root, 'design', toFiles(pinnedToHello()))
    const screen = json<{ root: { children: unknown[] } }>(root, 'design/screens/welcome-view.json')
    screen.root.children.splice(1, 1)
    write(root, 'design/screens/welcome-view.json', screen)

    const answer = checkProjectFolder(context(root), { path: 'design' })
    expect(answer.ok).toBe(true)
    expect(answer.warnings).toEqual([
      {
        file: 'design/comments.json',
        path: '$.threads[0]',
        id: 'thr_start000',
        message:
          'the thread is pinned to the element `n_hello000` of `WelcomeView`, which the screen no ' +
          'longer holds: Studio keeps the thread for a person to pin again',
      },
    ])
  })

  it('says how to start a project in a folder with no project.json', () => {
    const root = repository()
    mkdirSync(resolve(root, 'design'))
    const answer = checkProjectFolder(context(root), { path: 'design' })
    expect(answer.faults).toEqual([
      { file: 'design/project.json', path: '$', message: 'a project has a `project.json`' },
    ])
    expect(answer.notes.join('\n')).toContain('`new_project` (`polymorph project new`)')
  })

  it('refuses a folder that is not there, a file, and a version before that does not read', () => {
    const root = repository()
    put(root, 'design', toFiles(starter()))
    mkdirSync(resolve(root, 'empty'))
    const refusal = (args: { path: string; previous?: string }, at = root) => {
      try {
        checkProjectFolder(context(at), args)
      } catch (error) {
        expect(error).toBeInstanceOf(ProjectFolderError)
        return (error as Error).message
      }
      throw new Error('it was not refused')
    }
    expect(refusal({ path: 'missing' })).toBe('polymorph: there is no folder missing')
    expect(refusal({ path: 'package.json' })).toContain('package.json is a file')
    expect(refusal({ path: 'design', previous: 'empty' })).toContain(
      '`previous` names empty, which does not read as a design project',
    )
  })

  it('reads a folder by its absolute path with no project, and refuses a relative one', () => {
    const root = repository()
    put(root, 'design', toFiles(starter()))
    const full = resolve(root, 'design')
    const answer = checkProjectFolder(context(undefined), { path: full })
    expect(answer).toMatchObject({ ok: true, folder: full })
    expect(() => checkProjectFolder(context(undefined), { path: 'design' })).toThrow(
      'by its absolute path',
    )
  })
})

describe('new_project', () => {
  it('writes a project the check passes: a house system, its palette and no screens', () => {
    const root = repository()
    const answer = newProject(context(root), { path: 'design', name: 'Relay' })
    expect(answer).toMatchObject({
      created: true,
      folder: 'design',
      name: 'Relay',
      system: 'plain',
      palette: 'neutral',
      kept: [],
      faults: [],
    })
    expect([...answer.written].sort()).toEqual([
      'design/assets/assets.json',
      'design/canvas.json',
      'design/comments.json',
      'design/history/.gitignore',
      'design/palettes/neutral.json',
      'design/project.json',
      'design/systems/plain.json',
    ])
    expect(json(root, 'design/project.json')).toMatchObject({
      format: 'polymorph-project/1',
      polymorph: registry.version,
      name: 'Relay',
      main: { system: 'plain', palette: 'neutral' },
      screens: [],
      blocks: [],
    })
    expect(json(root, 'design/systems/plain.json')).toEqual(
      JSON.parse(readFileSync(resolve(ROOT, 'design/systems/plain.json'), 'utf8')),
    )
    expect(checkProjectFolder(context(root), { path: 'design' })).toMatchObject({
      ok: true,
      holds: { screens: 0, systems: 1, palettes: 1 },
    })
  })

  it('starts from a system the folder holds, keeps its files, and names the project for its directory', () => {
    const root = repository()
    const plain = JSON.parse(readFileSync(resolve(ROOT, 'design/systems/plain.json'), 'utf8'))
    put(root, 'design', [
      ['systems/relay.json', `${JSON.stringify({ ...plain, name: 'relay' }, null, 2)}\n`],
      ['README.md', '# The design\n'],
    ])
    const before = readFileSync(resolve(root, 'design/systems/relay.json'), 'utf8')

    const answer = newProject(context(root), { path: 'design', system: 'relay' })
    expect(answer).toMatchObject({ created: true, system: 'relay', palette: plain.defaultPalette })
    expect(answer.name).toBe(root.split('/').pop())
    expect(answer.kept).toEqual(['design/systems/relay.json'])
    expect(answer.written).not.toContain('design/systems/relay.json')
    expect(readFileSync(resolve(root, 'design/systems/relay.json'), 'utf8')).toBe(before)
    expect(checkProjectFolder(context(root), { path: 'design' }).ok).toBe(true)
  })

  it('writes into a git repository with no package.json, and into the project itself', () => {
    const root = repository('.git')
    expect(newProject(context(root), { path: '.' }).written).toContain('project.json')
    expect(checkProjectFolder(context(root), { path: '.' }).ok).toBe(true)
  })

  it('writes nothing when the folder as it would be has a fault, and says which', () => {
    const root = repository()
    put(root, 'design', [['screens/broken.json', '{ not JSON']])
    const answer = newProject(context(root), { path: 'design' })
    expect(answer.created).toBe(false)
    expect(answer.written).toEqual([])
    expect(answer.faults).toEqual([
      expect.objectContaining({ file: 'design/screens/broken.json', path: '$' }),
    ])
    expect(readdirSync(resolve(root, 'design'), { recursive: true })).toEqual([
      'screens',
      'screens/broken.json',
    ])
  })

  it('refuses a folder that is a project, a system it cannot find, a path out, and no repository', () => {
    const root = repository()
    newProject(context(root), { path: 'design' })
    const refusal = (args: { path: string; system?: string }, at = root): string => {
      try {
        newProject(context(at), args)
      } catch (error) {
        return (error as Error).message
      }
      throw new Error('it was not refused')
    }
    expect(refusal({ path: 'design' })).toContain('design/project.json is there already')
    expect(refusal({ path: 'other', system: 'nothing-called-this' })).toContain(
      'there is no system called "nothing-called-this" in other/systems or among the house systems',
    )
    expect(refusal({ path: '../outside' })).toContain('must stay inside')
    const bare = repository(null)
    expect(() => newProject(context(bare), { path: 'design' })).toThrow(RefusedWriteError)
    expect(refusal({ path: 'design' }, bare)).toContain('is not a git repository')
    expect(existsSync(resolve(bare, 'design'))).toBe(false)
  })
})

describe('polymorph project', () => {
  /** A run of the CLI in `root` with the real tools. */
  async function polymorph(root: string, argv: string[]) {
    const out: string[] = []
    const { code } = await main(
      {
        root,
        source: ROOT,
        registry,
        out: (line) => out.push(line),
        tools: toolCaller({ registry, root: ROOT, project: root }),
      } satisfies Cli,
      argv,
    )
    return { code, out: out.join('\n') }
  }

  it('starts a project with `new`, and checks it with `check`', async () => {
    const root = repository()
    const started = await polymorph(root, ['project', 'new', 'design', '--name', 'Relay'])
    expect(started.code).toBe(0)
    expect(started.out).toContain('  wrote      design/project.json')
    expect(started.out).toContain('  pairing    plain / neutral')

    const checked = await polymorph(root, ['project', 'check', 'design'])
    expect(checked.code).toBe(0)
    expect(checked.out.split('\n')).toEqual([
      'design: 0 screens, 0 blocks, 1 system, 1 palette, 0 assets, 0 frames, 0 comment threads.',
      'No faults.',
    ])
  })

  it('prints each fault as `path: sentence`, and exits 1', async () => {
    const root = repository()
    put(root, 'design', toFiles(starter()))
    write(root, 'design/screens/broken-view.json', {
      spec: 'polymorph-screen/1',
      name: 'BrokenView',
      purpose: 'A wrong tone.',
      inputs: [],
      root: { component: 'Badge', props: { tone: 'loud' }, children: ['New'] },
    })
    const { code, out } = await polymorph(root, ['project', 'check', 'design'])
    expect(code).toBe(1)
    expect(out.split('\n')).toEqual([
      'design/screens/broken-view.json $.root.props.tone: `Badge` prop `tone` wants ' +
        '`"info" | "warning" | "success" | "accent" | "danger" | "neutral"`, got "loud"',
      '1 fault.',
    ])

    // A fault in a whole file has no JSON path to print.
    writeFileSync(resolve(root, 'design/canvas.json'), '{')
    const broken = await polymorph(root, ['project', 'check', 'design'])
    expect(broken.out.split('\n')[0]).toMatch(/^design\/canvas\.json: the file is not JSON: /)
  })

  it('prints the ids a folder’s parts take, and keeps them with `--previous`', async () => {
    const root = repository()
    put(root, 'before', toFiles(starter()))
    cpSync(resolve(root, 'before'), resolve(root, 'after'), { recursive: true })
    const screen = json(root, 'after/screens/welcome-view.json')
    withoutIds(screen['root'])
    write(root, 'after/screens/welcome-view.json', screen)

    const { code, out } = await polymorph(root, [
      'project',
      'check',
      'after',
      '--previous',
      'before',
    ])
    expect(code).toBe(0)
    expect(out).toContain('  ids        after/screens/welcome-view.json  5 kept from before')
  })

  it('prints exactly the tool’s answer under `--json`', async () => {
    const root = repository()
    put(root, 'design', toFiles(pinnedToHello()))
    const answer = await toolCaller({ registry, root: ROOT, project: root })('check_project', {
      path: 'design',
    })
    const { code, out } = await polymorph(root, ['project', 'check', 'design', '--json'])
    expect(code).toBe(0)
    expect(JSON.parse(out)).toEqual(answer.value)

    const started = await polymorph(root, ['project', 'new', 'fresh', '--json'])
    expect(JSON.parse(started.out)).toMatchObject({ created: true, folder: 'fresh' })
  })

  it('reads a folder outside the project by its absolute path', async () => {
    const root = repository()
    const elsewhere = repository()
    put(elsewhere, 'design', toFiles(starter()))
    const { code, out } = await polymorph(root, ['project', 'check', resolve(elsewhere, 'design')])
    expect(code).toBe(0)
    expect(out).toContain(`${resolve(elsewhere, 'design')}: 2 screens`)
  })

  it('answers a command line it cannot read with exit 2, and a refusal with exit 1', async () => {
    const root = repository()
    put(root, 'design', toFiles(starter()))
    for (const [argv, said] of [
      [['project', 'check'], 'name one folder'],
      [['project', 'check', 'missing'], 'there is no folder missing'],
      [
        ['project', 'check', 'design', '--previous', 'gone'],
        '`--previous` there is no folder gone',
      ],
      [['project', 'new'], 'name one folder'],
      [['project'], 'polymorph project check <folder>'],
      [['project', 'frob'], 'no such verb "frob"'],
    ] as const) {
      const { code, out } = await polymorph(root, [...argv])
      expect(code, argv.join(' ')).toBe(2)
      expect(out, argv.join(' ')).toContain(said)
    }
    const refused = await polymorph(root, ['project', 'new', 'design'])
    expect(refused.code).toBe(1)
    expect(refused.out).toContain('design/project.json is there already')
  })
})
