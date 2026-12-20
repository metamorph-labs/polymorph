import { describe, expect, it } from 'vitest'

import { fromFiles, toFiles } from './files'
import { isId } from './ids'
import { PROJECT_FORMAT, PROJECT_VERSION, type Fault, type Project } from './model'
import { registry, seeded, starter, version0 } from './project.fixture'
import { nodesOf } from './tree'
import { upgrade, UPGRADES } from './upgrade'

/**
 * Upgrading an older project: every format below this one has a step, a project of format 0
 * reads as a lawful project with ids, and a project of a newer format is refused with the
 * version that wrote it.
 */

const faultsOf = (result: object): Fault[] => ('faults' in result ? (result.faults as Fault[]) : [])

const manifestWith = (fields: Record<string, unknown>) =>
  new Map([
    [
      'project.json',
      JSON.stringify({
        ...JSON.parse(toFiles(starter()).get('project.json') as string),
        ...fields,
      }),
    ],
  ])

describe('the steps', () => {
  it('has a step for every format below this one, each reading the format it is listed under', () => {
    expect(PROJECT_FORMAT).toBe(`polymorph-project/${PROJECT_VERSION}`)
    for (let version = 0; version < PROJECT_VERSION; version += 1) {
      const step = UPGRADES[version]
      expect(step, `format ${version}`).toBeDefined()
      expect(step?.from).toBe(version)
      expect(step?.changes.length).toBeGreaterThan(20)
    }
    expect(
      Object.keys(UPGRADES)
        .map(Number)
        .every((version) => version < PROJECT_VERSION),
    ).toBe(true)
  })
})

describe('a project of format 0', () => {
  const read = (): Project => {
    const result = fromFiles(version0(), registry, { random: seeded(31) })
    if ('faults' in result) throw new Error(JSON.stringify(result.faults, null, 2))
    return result.project
  }

  it('reads as a lawful project, every screen, element, frame and note with an id', () => {
    const project = read()
    expect(project.manifest.format).toBe(PROJECT_FORMAT)
    expect(project.manifest.blocks).toEqual([])
    const names = project.manifest.screens.map((id) => project.screens[id]?.name)
    expect(names).toEqual(['WelcomeView', 'SettingsView'])
    for (const screen of Object.values(project.screens)) {
      expect(isId(screen.id, 'screen')).toBe(true)
      for (const { node } of nodesOf(screen.root)) expect(isId(node.id, 'element')).toBe(true)
    }
    expect(project.canvas.frames.map((frame) => frame.screen)).toEqual(project.manifest.screens)
    expect(project.canvas.frames.every((frame) => isId(frame.id, 'frame'))).toBe(true)
    expect(isId(project.canvas.notes[0]?.id, 'note')).toBe(true)
  })

  it('moves each screen to the file its name gives', () => {
    const result = upgrade(version0(), seeded(31))
    if ('faults' in result) throw new Error('refused')
    expect(result.from).toBe(0)
    expect([...result.files.keys()].filter((path) => path.startsWith('screens/')).sort()).toEqual([
      'screens/settings-view.json',
      'screens/welcome-view.json',
    ])
  })

  it('reads the same for the same random source, and writes back as format 1', () => {
    expect(read()).toEqual(read())
    const written = toFiles(read())
    const again = fromFiles(written, registry)
    expect('project' in again && again.project).toEqual(read())
  })

  it('refuses a format 0 manifest whose screens are not a map of files', () => {
    expect(faultsOf(upgrade(manifestWith({ format: 'polymorph-project/0', screens: [] })))).toEqual(
      [
        {
          file: 'project.json',
          path: '$.screens',
          message: 'a project of format 0 lists its screens as an object from name to file',
        },
      ],
    )
    const files = manifestWith({
      format: 'polymorph-project/0',
      screens: { Welcome: 'screens/welcome.json' },
    })
    expect(faultsOf(upgrade(files))[0]).toMatchObject({ file: 'screens/welcome.json', path: '$' })
  })
})

describe('a project this version does not read', () => {
  it('passes a project of this format on unchanged', () => {
    const files = toFiles(starter())
    const result = upgrade(files)
    expect('files' in result && result.from).toBe(PROJECT_VERSION)
    expect('files' in result && result.files).toEqual(files)
  })

  it('refuses a newer format, and names the version of Polymorph that wrote it', () => {
    const [fault] = faultsOf(
      upgrade(manifestWith({ format: 'polymorph-project/2', polymorph: '2.3.0' })),
    )
    expect(fault).toMatchObject({ file: 'project.json', path: '$.format' })
    expect(fault?.message).toBe(
      'the project is in the format `polymorph-project/2`, which Polymorph 2.3.0 wrote, and this version reads `polymorph-project/1` and older — open it with Polymorph 2.3.0 or later',
    )
    expect(
      faultsOf(upgrade(manifestWith({ format: 'polymorph-project/9', polymorph: 7 })))[0]?.message,
    ).toMatch(/which a newer Polymorph wrote/)
  })

  it('refuses a manifest of another format', () => {
    expect(faultsOf(upgrade(manifestWith({ format: 'sketch/1' })))[0]?.message).toBe(
      'this is not a Polymorph project — its `format` is not `polymorph-project/1`',
    )
  })

  it('leaves a manifest it cannot read to the reader', () => {
    const files = new Map([['project.json', '{ not json']])
    expect(upgrade(files)).toEqual({ files, from: PROJECT_VERSION })
    expect(faultsOf(fromFiles(files, registry))[0]).toMatchObject({ file: 'project.json' })
  })
})
