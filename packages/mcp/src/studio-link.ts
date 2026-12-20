import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { encodeLink, LINK_LIMIT } from '@polymorph/project'
import type { Registry } from '@polymorph/registry'
import { admitTheme, type Palette, type System } from '@polymorph/theme'

/**
 * `open_in_studio`: a link that opens a system and a palette in Studio, the design tool on the
 * polymorph site, where a designer sees the theme on every member and changes it.
 *
 * The theme travels in the link's fragment (`#open=v1.theme.<payload>`), written by the project
 * core's link module, which Studio reads it back with. A browser never sends a fragment to a
 * server, so the theme reaches no server. The tool admits the pair with the theme engine first,
 * so a link always opens a theme the engine draws, and refuses a payload over the link's limit.
 * It reads the shipped documents a name points at, and writes nothing.
 */

/** Studio's address on the site, which the published packages name as their `homepage`. */
export const STUDIO_URL = 'https://polymorph.dev/studio'

/** What comes before a link's payload in Studio's address. */
export const OPEN_PREFIX = '#open='

type Document = Record<string, unknown>

export interface OpenInStudioArgs {
  /** A shipped system by name, or a system document. */
  system?: string | Document
  /** A shipped palette by name, or a palette document. Omitted, the system's default palette. */
  palette?: string | Document
  /** An answer of `propose_theme`, whose `system` and `palette` are the pair. */
  proposal?: Document
}

export interface OpenInStudioAnswer {
  /** The link: Studio's address and the theme in its fragment. */
  url: string
  system: string
  palette: string
  /** How many characters the link's payload has, and the most it may have. */
  size: number
  limit: number
  /** What Studio does with the pair that its author may not expect. */
  notes: string[]
  next: string
}

/** A request the tool cannot answer, in a sentence an agent acts on. */
export class StudioLinkError extends Error {}

const isDocument = (value: unknown): value is Document =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The system and palette the arguments name, as documents. */
function pairOf(context: { registry: Registry; root: string }, args: OpenInStudioArgs) {
  const { systems, palettes } = context.registry.theme
  const shipped = (file: string): Document =>
    JSON.parse(readFileSync(resolve(context.root, file), 'utf8')) as Document
  const names = (entries: readonly { name: string }[]) =>
    entries.map((entry) => `\`${entry.name}\``).join(', ')

  if (args.proposal !== undefined) {
    if (args.system !== undefined || args.palette !== undefined) {
      throw new StudioLinkError(
        'open_in_studio takes a `proposal` or a `system` and `palette`, not both.',
      )
    }
    if (!isDocument(args.proposal.system) || !isDocument(args.proposal.palette)) {
      throw new StudioLinkError(
        '`proposal` is an answer of `propose_theme`: an object with a `system` and a `palette` document.',
      )
    }
    return { system: args.proposal.system, palette: args.proposal.palette }
  }

  if (args.system === undefined) {
    throw new StudioLinkError(
      'name the theme: `system` and `palette`, each a shipped one by name or a document, or ' +
        'a `proposal` from `propose_theme`.',
    )
  }
  let system: Document
  if (isDocument(args.system)) {
    system = args.system
  } else {
    const entry = systems.find((candidate) => candidate.name === args.system)
    if (entry === undefined) {
      throw new StudioLinkError(
        `no shipped system is called \`${args.system}\`. The systems are ${names(systems)}, or ` +
          'pass a system document.',
      )
    }
    system = shipped(entry.file)
  }

  const wanted = args.palette ?? system.defaultPalette
  if (isDocument(wanted)) return { system, palette: wanted }
  if (typeof wanted !== 'string' || wanted === '') {
    throw new StudioLinkError('the system names no `defaultPalette`, so pass the palette.')
  }
  const entry = palettes.find((candidate) => candidate.name === wanted)
  if (entry === undefined) {
    throw new StudioLinkError(
      args.palette === undefined
        ? `the system’s palette \`${wanted}\` is not a shipped one, so pass its document as \`palette\`.`
        : `no shipped palette is called \`${wanted}\`. The palettes are ${names(palettes)}, or ` +
            'pass a palette document.',
    )
  }
  return { system, palette: shipped(entry.file) }
}

/** The link that opens the pair in Studio, once the theme engine admits it. */
export async function openInStudio(
  context: { registry: Registry; root: string },
  args: OpenInStudioArgs,
): Promise<OpenInStudioAnswer> {
  const pair = pairOf(context, args)
  const notes: string[] = []
  // Studio opens a linked palette without its more-contrast partner, which the link does not carry.
  const { moreContrast, ...palette } = pair.palette
  if (typeof moreContrast === 'string') {
    notes.push(
      `Studio opens the palette without its more-contrast partner \`${moreContrast}\`, which a ` +
        'link does not carry.',
    )
  }
  const admission = admitTheme({ system: pair.system, palette })
  if (admission.faults.length > 0) {
    throw new StudioLinkError(
      'the theme is not lawful, so no link was made: ' +
        `${admission.faults.map((fault) => `${fault.law}: ${fault.message}`).join('; ')}.`,
    )
  }
  const encoded = await encodeLink({
    kind: 'theme',
    system: pair.system as unknown as System,
    palette: palette as unknown as Palette,
  })
  if ('fault' in encoded) {
    throw new StudioLinkError(`the link is too long: ${encoded.fault}.`)
  }
  return {
    url: `${STUDIO_URL}${OPEN_PREFIX}${encoded.text}`,
    system: String(pair.system.name),
    palette: String(palette.name),
    size: encoded.text.length,
    limit: LINK_LIMIT,
    notes,
    next:
      'Give the link to the designer. Studio asks before it adds the theme to the project they ' +
      'have open, or starts a project that wears it.',
  }
}
