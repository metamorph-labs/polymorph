import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { decodeLink, LINK_LIMIT } from '@polymorph/project'
import { proposeTheme } from '@polymorph/project/propose'
import { describe, expect, it } from 'vitest'

import { registry, ROOT } from '../../project/src/project.fixture'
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
