import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'

import { decodeLink, LINK_LIMIT, toFiles, type ScreenElement } from '@polymorph/project'
import { proposeTheme } from '@polymorph/project/propose'
import { afterAll, describe, expect, it } from 'vitest'

import { registry, ROOT, starter, WELCOME } from '../../project/src/project.fixture'
import { OPEN_PREFIX, openInStudio, STUDIO_URL, StudioLinkError } from './studio-link'

/**
 * `open_in_studio` makes a link Studio opens: the theme a link carries is read back by the
 * project core's link module, as Studio reads it, and is the pair the tool was given. A pair the
 * theme engine refuses, a name the catalogue lacks and a payload over the link's limit are
 * refused with a sentence that says why.
 */

const context = { registry, root: ROOT }
const shipped = (folder: string, name: string) =>
  JSON.parse(readFileSync(resolve(ROOT, `design/${folder}/${name}.json`), 'utf8')) as Record<
    string,
    unknown
  >

/** The theme a link opens, read back as Studio reads it. */
async function opened(url: string) {
  expect(url.startsWith(`${STUDIO_URL}${OPEN_PREFIX}v1.theme.`)).toBe(true)
  const linked = await decodeLink(
    url.slice(url.indexOf(OPEN_PREFIX) + OPEN_PREFIX.length),
    registry,
  )
  if ('faults' in linked) throw new Error(linked.faults.map((fault) => fault.message).join('; '))
  if (linked.kind !== 'theme') throw new Error('the link carries a screen')
  return linked
}

describe('openInStudio', () => {
  it('links a shipped system with its default palette, by name', async () => {
    const answer = await openInStudio(context, { system: 'journal' })
    const linked = await opened(answer.url)
    expect(linked.system).toEqual(shipped('systems', 'journal'))
    expect(linked.palette.name).toBe(answer.palette)
    expect(answer.system).toBe('journal')
    expect(answer.size).toBeLessThanOrEqual(LINK_LIMIT)
    expect(answer.limit).toBe(LINK_LIMIT)
  })

  it('links the pair a proposal holds', async () => {
    const proposal = proposeTheme(registry.theme, {
      intent: 'calm teal for Harbour',
      name: 'Harbour',
    })
    expect(proposal.lawful).toBe(true)
    const answer = await openInStudio(context, {
      proposal: proposal as unknown as Record<string, unknown>,
    })
    const linked = await opened(answer.url)
    expect(linked.system).toEqual(proposal.system)
    expect(linked.palette).toEqual(proposal.palette)
    expect(answer.system).toBe('harbour')
  })

  it('leaves a palette’s more-contrast partner out, and says so', async () => {
    const palette = { ...shipped('palettes', 'neutral'), moreContrast: 'neutral-strong' }
    const answer = await openInStudio(context, { system: 'plain', palette })
    const linked = await opened(answer.url)
    expect(linked.palette.moreContrast).toBeUndefined()
    expect(answer.notes.join(' ')).toContain('more-contrast partner')
  })

  it('refuses an unlawful pair, a name the catalogue lacks and a request that names two pairs', async () => {
    const refusal = (args: Parameters<typeof openInStudio>[1]) =>
      openInStudio(context, args).then(
        () => 'answered',
        (error: unknown) => {
          expect(error).toBeInstanceOf(StudioLinkError)
          return (error as Error).message
        },
      )
    expect(await refusal({})).toContain('name the theme')
    expect(await refusal({ system: 'nothing-called-this' })).toContain(
      'no shipped system is called `nothing-called-this`',
    )
    expect(await refusal({ system: 'plain', palette: 'nothing-called-this' })).toContain(
      'no shipped palette is called',
    )
    expect(await refusal({ system: 'plain', proposal: {} })).toContain('not both')
    expect(await refusal({ proposal: { system: 'plain' } })).toContain('`proposal` is an answer')
    const plain = shipped('systems', 'plain')
    expect(await refusal({ system: { ...plain, axes: 'none' }, palette: 'neutral' })).toContain(
      'the theme is not lawful, so no link was made',
    )
  })

  it('refuses a theme too large for a link', async () => {
    const plain = shipped('systems', 'plain')
    const system = {
      ...plain,
      overrides: {
        ...(plain.overrides as object),
        exceptions: [
          {
            component: 'card',
            family: 'radius',
            class: 'surface',
            step: 'lg',
            because: randomBytes(48_000).toString('hex'),
          },
        ],
      },
    }
    await expect(openInStudio(context, { system, palette: 'neutral' })).rejects.toThrow(
      'the link is too long',
    )
  })

  it('names Studio on the site the published tools name as their home', () => {
    const tools = JSON.parse(
      readFileSync(resolve(ROOT, 'packages/tools/package.json'), 'utf8'),
    ) as {
      homepage: string
    }
    expect(STUDIO_URL).toBe(`${tools.homepage}/studio`)
  })
})

const temporaries: string[] = []
afterAll(() => {
  for (const path of temporaries) rmSync(path, { recursive: true, force: true })
})

/** A repository with the files given, by their paths in it. */
function repository(files: Iterable<[string, string | Uint8Array]>): string {
  const root = mkdtempSync(resolve(tmpdir(), 'polymorph-studio-link-'))
  temporaries.push(root)
  for (const [path, content] of files) {
    mkdirSync(dirname(resolve(root, path)), { recursive: true })
    writeFileSync(resolve(root, path), content)
  }
  return root
}

/** The welcome screen as a spec without its image, since a link carries no files. */
function welcome(): Record<string, unknown> {
  const screen = structuredClone(WELCOME)
  delete screen.theme
  ;(screen.root.children as ScreenElement[]).splice(0, 1)
  return screen as unknown as Record<string, unknown>
}

/** The screen a link opens, read back as Studio reads it. */
async function openedScreen(url: string) {
  expect(url.startsWith(`${STUDIO_URL}${OPEN_PREFIX}v1.screen.`)).toBe(true)
  const linked = await decodeLink(
    url.slice(url.indexOf(OPEN_PREFIX) + OPEN_PREFIX.length),
    registry,
  )
  if ('faults' in linked) throw new Error(linked.faults.map((fault) => fault.message).join('; '))
  if (linked.kind !== 'screen') throw new Error('the link carries a theme')
  return linked
}

describe('openInStudio with a screen', () => {
  it('links a spec with its blocks in the pair it names, and the screen wears it', async () => {
    const help = starter().blocks['blk_help0000'] as unknown as Record<string, unknown>
    const answer = await openInStudio(context, {
      screen: welcome(),
      blocks: [help],
      system: 'journal',
    })
    const linked = await openedScreen(answer.url)
    expect(answer).toMatchObject({ screen: 'WelcomeView', blocks: 1, system: 'journal' })
    expect(linked.theme?.system).toEqual(shipped('systems', 'journal'))
    expect(linked.theme?.palette.name).toBe(answer.palette)
    expect(linked.screen.theme).toEqual({ system: 'journal', palette: answer.palette })
    expect(linked.blocks).toEqual([help])
    expect(answer.size).toBeLessThanOrEqual(LINK_LIMIT)
    // The spec as JSON text gives the same link.
    const text = await openInStudio(context, {
      screen: JSON.stringify(welcome()),
      blocks: [help],
      system: 'journal',
    })
    expect(text.url).toBe(answer.url)
  })

  it('reads a design project’s screen with its blocks and the pairing it wears there', async () => {
    const project = starter()
    const screen = project.screens['scr_welcome0']!
    ;(screen.root.children as ScreenElement[]).splice(0, 1)
    project.comments = []
    const root = repository(
      [...toFiles(project)].map(([path, content]) => [`design/${path}`, content] as const),
    )
    const answer = await openInStudio(
      { ...context, project: root },
      { screen: 'design/screens/welcome-view.json' },
    )
    const linked = await openedScreen(answer.url)
    expect(answer).toMatchObject({ screen: 'WelcomeView', blocks: 1 })
    expect(linked.theme?.system.name).toBe('plain')
    expect(linked.theme?.palette.name).toBe('neutral')
    expect(linked.blocks.map((block) => block.name)).toEqual(['Help footer'])
    expect(answer.notes[0]).toContain('the design project design')
    await expect(
      openInStudio(
        { ...context, project: root },
        { screen: 'design/screens/welcome-view.json', blocks: [] },
      ),
    ).rejects.toThrow('brings its own blocks')
  })

  it('draws a spec in the project’s own pairing when it names none', async () => {
    const root = repository([
      [
        'polymorph.json',
        JSON.stringify({
          version: '1.0.0',
          dir: 'src/polymorph',
          components: [],
          systems: ['journal'],
          palettes: ['amethyst'],
          files: {},
        }),
      ],
      ['screens/welcome.json', JSON.stringify(welcome())],
    ])
    const help = starter().blocks['blk_help0000'] as unknown as Record<string, unknown>
    const answer = await openInStudio(
      { ...context, project: root },
      { screen: 'screens/welcome.json', blocks: [help] },
    )
    expect(answer).toMatchObject({ system: 'journal', palette: 'amethyst' })
    expect(answer.notes).toContain(
      'The screen wears the project’s own pairing, as polymorph.json names it.',
    )
  })

  it('refuses a screen Studio would refuse, one that names a file, and blocks with no screen', async () => {
    const refusal = (args: Parameters<typeof openInStudio>[1]) =>
      openInStudio(context, args).then(
        () => 'answered',
        (error: unknown) => {
          expect(error).toBeInstanceOf(StudioLinkError)
          return (error as Error).message
        },
      )
    expect(await refusal({ screen: welcome() })).toContain('name the system the screen is drawn in')
    expect(await refusal({ screen: welcome(), system: 'plain' })).toContain(
      'Studio would refuse the screen',
    )
    const image = structuredClone(WELCOME) as unknown as Record<string, unknown>
    expect(await refusal({ screen: image, system: 'plain' })).toContain('a link carries no files')
    expect(await refusal({ blocks: [], system: 'plain' })).toContain(
      '`blocks` come with a `screen`',
    )
    expect(await refusal({ screen: '{ nope', system: 'plain' })).toContain('`screen` is not JSON')
    expect(await refusal({ screen: '/no/such/screen.json', system: 'plain' })).toContain(
      'there is no file',
    )
  })
})
