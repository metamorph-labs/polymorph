import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { checkProject, type CheckResult } from './check'
import { fromFiles, toFiles } from './files'
import { isId } from './ids'
import type { Fault, Project } from './model'
import {
  ICON,
  readJson,
  registry,
  ROOT,
  seeded,
  starter,
  withHouseScreens,
} from './project.fixture'
import { LIMITS } from './safe'
import { nodesOf } from './tree'

/**
 * A project as the files of its folder: written in one form whatever order its keys were built
 * in, read back as it was, and read leniently where a hand or an agent leaves something out.
 */

const lawful = (result: CheckResult): Project => {
  if ('faults' in result) throw new Error(JSON.stringify(result.faults, null, 2))
  return result.project
}
const faultsOf = (result: CheckResult): Fault[] => ('faults' in result ? result.faults : [])
const text = (files: Map<string, string | Uint8Array>, path: string): string => {
  const content = files.get(path)
  if (typeof content !== 'string') throw new Error(`${path} is not text`)
  return content
}

/** A value with its objects' keys in a shuffled order, at every depth. */
function shuffled<T>(value: T, random: () => number): T {
  if (Array.isArray(value)) return value.map((item) => shuffled(item, random)) as T
  if (value instanceof Uint8Array) return value
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value)
    for (let index = entries.length - 1; index > 0; index -= 1) {
      const other = Math.floor(random() * (index + 1))
      ;[entries[index], entries[other]] = [entries[other]!, entries[index]!]
    }
    return Object.fromEntries(entries.map(([key, item]) => [key, shuffled(item, random)])) as T
  }
  return value
}

const mulberry = (seed: number) => {
  const bytes = seeded(seed)
  return () => bytes(new Uint8Array(1))[0]! / 256
}

describe('writing a project', () => {
  it('reads back as the project it was', () => {
    for (const built of [starter(), withHouseScreens()]) {
      const project = lawful(checkProject(built, registry))
      expect(lawful(fromFiles(toFiles(project), registry))).toEqual(project)
    }
  })

  it('writes the same bytes on every run and for every order of the input’s keys', () => {
    const project = starter()
    const first = toFiles(project)
    expect(toFiles(project)).toEqual(first)
    for (const seed of [1, 2, 3, 4, 5]) {
      const again = toFiles(shuffled(project, mulberry(seed)))
      expect([...again.keys()]).toEqual([...first.keys()])
      expect(again).toEqual(first)
    }
  })

  it('lists its files in a fixed order, and leaves `history/` out', () => {
    expect([...toFiles(starter()).keys()]).toEqual([
      'project.json',
      'systems/plain.json',
      'palettes/neutral.json',
      'screens/welcome-view.json',
      'screens/settings-view.json',
      'blocks/help-footer.json',
      'assets/assets.json',
      'assets/icons/arrow.svg',
      'assets/images/logo.png',
      'canvas.json',
      'comments.json',
    ])
  })

  it('writes keys in the format’s order, props in the alphabet’s, as two-space JSON', () => {
    const files = toFiles(starter())
    const screen = text(files, 'screens/welcome-view.json')
    expect(screen.endsWith('}\n')).toBe(true)
    expect(Object.keys(JSON.parse(screen) as object)).toEqual([
      'spec',
      'id',
      'name',
      'purpose',
      'theme',
      'inputs',
      'states',
      'root',
    ])
    expect(screen).toContain(
      '        "id": "n_image000",\n        "component": "Image",\n        "props": {\n          "alt": "Fernlight",\n          "src": {\n            "$asset": "ast_logo0000"\n          }',
    )
    expect(text(files, 'project.json')).toBe(
      `${JSON.stringify(
        {
          format: 'polymorph-project/1',
          polymorph: '1.0.30',
          name: 'Relay',
          main: { system: 'plain', palette: 'neutral' },
          screens: ['scr_welcome0', 'scr_settings'],
          blocks: ['blk_help0000'],
        },
        null,
        2,
      )}\n`,
    )
  })

  it('writes every house system and palette byte for byte as `design/` holds it', () => {
    const systems = readdirSync(resolve(ROOT, 'design/systems')).filter((name) =>
      name.endsWith('.json'),
    )
    const palettes = readdirSync(resolve(ROOT, 'design/palettes')).filter((name) =>
      name.endsWith('.json'),
    )
    expect(systems.length).toBeGreaterThan(5)
    const project = starter()
    for (const name of systems)
      project.systems[name.slice(0, -5)] = readJson(`design/systems/${name}`) as never
    for (const name of palettes)
      project.palettes[name.slice(0, -5)] = readJson(`design/palettes/${name}`) as never
    const checked = lawful(checkProject(shuffled(project, mulberry(8)), registry))
    const files = toFiles(checked)
    for (const name of systems) {
      expect(files.get(`systems/${name}`), name).toBe(
        readFileSync(resolve(ROOT, 'design/systems', name), 'utf8'),
      )
    }
    for (const name of palettes) {
      expect(files.get(`palettes/${name}`), name).toBe(
        readFileSync(resolve(ROOT, 'design/palettes', name), 'utf8'),
      )
    }
  })
})

describe('reading a project', () => {
  const files = () => toFiles(starter())
  const welcomeWithout = (strip: (screen: Record<string, unknown>) => void) => {
    const out = files()
    const screen = JSON.parse(text(out, 'screens/welcome-view.json')) as Record<string, unknown>
    strip(screen)
    out.set('screens/welcome-view.json', JSON.stringify(screen))
    return out
  }
  const dropIds = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(dropIds)
    if (typeof value === 'object' && value !== null) {
      return Object.fromEntries(
        Object.entries(value)
          .filter(([key]) => key !== 'id')
          .map(([key, item]) => [key, dropIds(item)]),
      )
    }
    return value
  }

  it('gives a screen whose ids were removed the ids it had, with the project before', () => {
    const previous = lawful(checkProject(starter(), registry))
    const edited = welcomeWithout((screen) => {
      screen['root'] = dropIds(screen['root'])
      delete screen['id']
    })
    const read = lawful(fromFiles(edited, registry, { previous }))
    expect(read).toEqual(previous)
  })

  it('gives the elements whose ids were removed new ones, without the project before', () => {
    const read = lawful(
      fromFiles(
        welcomeWithout((screen) => {
          const children = (screen['root'] as { children: Record<string, unknown>[] }).children
          delete children[0]!['id']
          delete children[1]!['id']
        }),
        registry,
        { random: seeded(1) },
      ),
    )
    const [image, hello, start] = read.screens['scr_welcome0']!.root.children as { id: string }[]
    expect(isId(image!.id, 'element') && isId(hello!.id, 'element')).toBe(true)
    expect([image!.id, hello!.id]).not.toContain('n_image000')
    expect(start!.id).toBe('n_start000')
    expect(nodesOf(read.screens['scr_welcome0']!.root)).toHaveLength(5)
  })

  it('lists a screen file the manifest does not, at the end, with an id of its own', () => {
    const out = files()
    const manifest = JSON.parse(text(out, 'project.json')) as { screens: string[] }
    manifest.screens = ['scr_welcome0']
    out.set('project.json', JSON.stringify(manifest))
    const read = lawful(fromFiles(out, registry))
    expect(read.manifest.screens).toEqual(['scr_welcome0', 'scr_settings'])
  })

  it('reads a copied screen file as a screen of its own', () => {
    const out = files()
    const copy = JSON.parse(text(out, 'screens/welcome-view.json')) as Record<string, unknown>
    copy['name'] = 'WelcomeAgainView'
    out.set('screens/welcome-again-view.json', JSON.stringify(copy))
    const read = lawful(
      fromFiles(out, registry, { previous: lawful(checkProject(starter(), registry)) }),
    )
    expect(Object.keys(read.screens)).toHaveLength(3)
    const again = Object.values(read.screens).find((screen) => screen.name === 'WelcomeAgainView')!
    expect(again.id).not.toBe('scr_welcome0')
    expect(read.screens['scr_welcome0']).toEqual(starter().screens['scr_welcome0'])
    expect(read.manifest.screens.at(-1)).toBe(again.id)
  })

  it('reads a folder with no canvas or comments, and leaves files it does not name alone', () => {
    const out = files()
    out.delete('canvas.json')
    out.delete('comments.json')
    out.set('README.md', '# Relay')
    out.set('systems/plain.md', 'The quiet default.')
    const result = fromFiles(out, registry)
    expect(faultsOf(result)).toEqual([])
    expect(lawful(result).canvas).toEqual({ frames: [], groups: [], arrows: [], notes: [] })
    expect(lawful(result).comments).toEqual([])
  })

  it('reads an SVG through the sanitiser', () => {
    const out = files()
    out.set('assets/icons/arrow.svg', ICON.replace('<path', '<script>alert(1)</script><path'))
    const read = lawful(fromFiles(out, registry))
    expect(new TextDecoder().decode(read.files['ast_arrow000'])).toBe(ICON)
  })

  it('names the file that is not JSON, not UTF-8 or not there', () => {
    const out = files()
    out.set('canvas.json', '{ "frames": ')
    out.set('palettes/neutral.json', new Uint8Array([0xff, 0xfe, 0x00]))
    expect(
      faultsOf(fromFiles(out, registry)).map((fault) => [fault.file, fault.message.split(':')[0]]),
    ).toEqual([
      ['palettes/neutral.json', 'the file is not UTF-8 text'],
      ['canvas.json', 'the file is not JSON'],
    ])
    const bare = files()
    bare.delete('project.json')
    expect(faultsOf(fromFiles(bare, registry))[0]).toMatchObject({ file: 'project.json' })
    const wrapped = files()
    wrapped.set('comments.json', '[]')
    wrapped.set('assets/assets.json', '{ "assets": [], "more": 1 }')
    expect(faultsOf(fromFiles(wrapped, registry)).map((fault) => fault.file)).toEqual([
      'comments.json',
      'assets/assets.json',
    ])
  })

  it('refuses a folder over the size limit before it reads a file', () => {
    const out = new Map<string, string | Uint8Array>([
      ['big.bin', new Uint8Array(LIMITS.project + 1)],
    ])
    expect(faultsOf(fromFiles(out, registry))[0]?.message).toBe(
      'a project may be at most 50 MB, and this one is 50 MB (52428801 bytes)',
    )
  })
})
