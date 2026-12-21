import { paletteSchema, systemSchema, type Palette, type System } from '@polymorph/theme'
import { describe, expect, it } from 'vitest'

import { toBase64Url } from './base64'
import { decodeLink, encodeLink, LINK_LIMIT, MAX_INFLATED, type LinkPayload } from './link'
import type { Block, Fault, Screen, ScreenElement } from './model'
import { readJson, registry, seeded, starter, WELCOME } from './project.fixture'
import { isId } from './ids'
import { nodesOf } from './tree'

/**
 * A Studio link: one theme, or one screen with its states and the blocks it places, compressed
 * into the text after `#`, and checked as a project file is when it is opened.
 */

const faultsOf = (result: object): Fault[] => ('faults' in result ? (result.faults as Fault[]) : [])

const THEME: LinkPayload = {
  kind: 'theme',
  system: systemSchema.parse(readJson('design/systems/press.json')) as System,
  palette: paletteSchema.parse(readJson('design/palettes/ochre.json')) as Palette,
}

/** The welcome screen without its image, since a link carries no assets. */
const screenPayload = (): LinkPayload & { kind: 'screen' } => {
  const screen = structuredClone(WELCOME)
  delete screen.theme
  ;(screen.root.children as ScreenElement[]).splice(0, 1)
  return { kind: 'screen', screen, blocks: [starter().blocks['blk_help0000'] as Block] }
}

const encoded = async (payload: LinkPayload): Promise<string> => {
  const result = await encodeLink(payload)
  if ('fault' in result) throw new Error(result.fault)
  return result.text
}

/** Text deflated as a link's data is. */
async function deflated(text: string): Promise<string> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()))
}

describe('a link’s payload', () => {
  it('carries a theme and reads back as it', async () => {
    const text = await encoded(THEME)
    expect(text).toMatch(/^v1\.theme\.[A-Za-z0-9_-]+$/)
    expect(await decodeLink(text, registry)).toEqual(THEME)
    expect(await decodeLink(`#${text}`, registry)).toEqual(THEME)
  })

  it('carries a screen with its states and blocks, and reads back as it', async () => {
    const payload = screenPayload()
    const text = await encoded(payload)
    expect(text.startsWith('v1.screen.')).toBe(true)
    expect(await decodeLink(text, registry)).toEqual(payload)
  })

  it('carries a screen with the theme it wears, and reads back as it', async () => {
    const payload = {
      ...screenPayload(),
      theme: { system: THEME.system, palette: THEME.palette },
    } as LinkPayload & { kind: 'screen' }
    payload.screen.theme = { system: THEME.system.name, palette: THEME.palette.name }
    const text = await encoded(payload)
    expect(await decodeLink(text, registry)).toEqual(payload)
    // The theme is checked as a theme link's is, at its place in the payload.
    const document = JSON.parse(JSON.stringify(payload)) as Record<string, unknown>
    delete (document['theme'] as { palette?: unknown }).palette
    const { kind: _kind, ...body } = document
    const broken = await decodeLink(`v1.screen.${await deflated(JSON.stringify(body))}`, registry)
    expect(faultsOf(broken)[0]?.path).toBe('$.theme.palette')
  })

  it('writes the same text whatever order the payload’s keys are in', async () => {
    const payload = screenPayload()
    const reversed = JSON.parse(JSON.stringify(payload), (_key, value: unknown) =>
      typeof value === 'object' && value !== null && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).reverse())
        : value,
    ) as LinkPayload
    expect(await encoded(reversed)).toBe(await encoded(payload))
  })

  it('gives a screen and blocks without ids new ones', async () => {
    /** The value with the ids of the screen and its nodes taken out; states keep theirs. */
    const strip = (value: unknown, top = false): unknown => {
      if (Array.isArray(value)) return value.map((item) => strip(item))
      if (typeof value !== 'object' || value === null) return value
      const node = top || 'component' in value || '$block' in value
      return Object.fromEntries(
        Object.entries(value)
          .filter(([key]) => !(node && key === 'id'))
          .map(([key, item]) => [key, strip(item)]),
      )
    }
    const { screen, blocks } = screenPayload()
    const text = `v1.screen.${await deflated(
      JSON.stringify({
        screen: strip(screen, true),
        blocks: blocks.map((block) => ({ ...block, root: strip(block.root) })),
      }),
    )}`
    const result = await decodeLink(text, registry)
    if (!('kind' in result) || result.kind !== 'screen') throw new Error(JSON.stringify(result))
    expect(isId(result.screen.id, 'screen')).toBe(true)
    const ids = [...nodesOf(result.screen.root), ...nodesOf(result.blocks[0]!.root)].map(
      ({ node }) => node.id,
    )
    expect(ids.every((id) => isId(id, 'element'))).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('a link that is refused', () => {
  it('is too large to encode, and says to save a project file instead', async () => {
    const bytes = seeded(41)(new Uint8Array(LINK_LIMIT))
    const words = toBase64Url(bytes)
    const payload = screenPayload()
    ;(payload.screen.root.children as ScreenElement[]).push({
      id: 'n_bulk0000',
      component: 'Text',
      children: [words],
    })
    const result = await encodeLink(payload)
    expect('fault' in result && result.fault).toMatch(
      /^a link’s payload may be at most 32 KB, and this one is [\d.]+ KB — save the project as a file to share this$/,
    )
    expect(
      faultsOf(await decodeLink(`v1.screen.${'A'.repeat(LINK_LIMIT)}`, registry))[0]?.message,
    ).toMatch(/at most 32 KB/)
  })

  it('names what is wrong with its form', async () => {
    const message = async (text: string) => faultsOf(await decodeLink(text, registry))[0]?.message
    expect(await message('theme')).toMatch(/reads `v1\.<kind>\.<data>`/)
    expect(await message('v2.theme.AAAA')).toBe(
      'the link is of version 2, which a newer Polymorph makes — open it with a newer Studio',
    )
    expect(await message('v0.theme.AAAA')).toBe('no version of Polymorph makes links of version 0')
    expect(await message('v1.font.AAAA')).toBe(
      'a link carries a `theme` or a `screen`, and this one a `font`',
    )
    expect(await message('v1.theme.A')).toBe('the link’s data is not URL-safe base64')
    expect(await message('v1.theme.____')).toBe('the link’s data is not compressed as a link’s is')
    expect(await message(`v1.theme.${await deflated('not json')}`)).toBe(
      'the link’s data is not JSON',
    )
    expect(await message(`v1.theme.${await deflated('[1]')}`)).toBe('the link’s data is an object')
  })

  it('stops reading data that inflates past the limit', async () => {
    const bomb = await deflated(`{"system":"${'0'.repeat(MAX_INFLATED * 2)}"}`)
    expect(bomb.length).toBeLessThan(LINK_LIMIT)
    expect(faultsOf(await decodeLink(`v1.theme.${bomb}`, registry))[0]?.message).toBe(
      'the link’s data inflates to more than 1 MB',
    )
  })

  it('checks a theme and a screen as a project’s are checked', async () => {
    const theme = await deflated(
      JSON.stringify({
        system: { ...THEME.system, axes: { geometry: 'wobbly' } },
        palette: THEME.palette,
      }),
    )
    expect(
      faultsOf(await decodeLink(`v1.theme.${theme}`, registry)).map((fault) => fault.path)[0],
    ).toMatch(/^\$\.system\.axes/)
    const extra = await deflated(
      JSON.stringify({ system: THEME.system, palette: THEME.palette, script: 'x' }),
    )
    expect(faultsOf(await decodeLink(`v1.theme.${extra}`, registry))).toEqual([
      {
        file: '',
        path: '$.script',
        message: 'a theme link holds `system` and `palette`, and nothing else',
      },
    ])
    const { screen, blocks } = screenPayload()
    ;(screen.root.children as ScreenElement[])[0]!.props = { colour: 'red' }
    const faults = faultsOf(
      await decodeLink(`v1.screen.${await deflated(JSON.stringify({ screen, blocks }))}`, registry),
    )
    expect(faults.map((fault) => [fault.file, fault.path])).toEqual([
      ['', '$.screen.root.children[0].props.colour'],
    ])
  })

  it('names a block the link carries that is not a block', async () => {
    const { screen, blocks } = screenPayload()
    const text = await deflated(
      JSON.stringify({ screen, blocks: [{ ...blocks[0], name: 7 }, 'block'] }),
    )
    expect(faultsOf(await decodeLink(`v1.screen.${text}`, registry))).toEqual([
      { file: '', path: '$.blocks[0].name', message: 'expected a string, got a number' },
      { file: '', path: '$.blocks[1]', message: 'a block is an object with a `root`' },
    ])
  })

  it('refuses a screen that names an asset, since a link carries none', async () => {
    const screen: Screen = { ...structuredClone(WELCOME), theme: undefined } as Screen
    delete screen.theme
    const faults = faultsOf(
      await decodeLink(
        `v1.screen.${await deflated(JSON.stringify({ screen, blocks: [starter().blocks['blk_help0000']] }))}`,
        registry,
      ),
    )
    expect(faults.map((fault) => fault.path)).toEqual([
      '$.screen.root.children[0].props.src.$asset',
    ])
  })
})
