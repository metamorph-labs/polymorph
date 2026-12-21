import { existsSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'

import {
  blocksPlacedBy,
  decodeLink,
  encodeLink,
  fromFiles,
  LINK_LIMIT,
  MANIFEST_FILE,
  namedAssets,
  pairingOf,
  screenFile,
  upgrade,
  type Block,
  type LinkPayload,
  type Screen,
} from '@polymorph/project'
import type { Registry } from '@polymorph/registry'
import { admitTheme, type Palette, type System } from '@polymorph/theme'

import { folderAt, ProjectFolderError, readFolder } from './design-project'
import { projectPairing } from './project-theme'

/**
 * `open_in_studio`: a link that opens a theme, or a screen in the theme it wears, in Studio, the
 * design tool on the polymorph site, where a designer sees it and changes it.
 *
 * What the link opens travels in its fragment (`#open=v1.theme.<payload>` or
 * `#open=v1.screen.<payload>`), written by the project core's link module, which Studio reads it
 * back with. A browser never sends a fragment to a server, so nothing reaches a server. The tool
 * admits the pair with the theme engine first, so a link always opens a theme the engine draws,
 * reads a screen back as Studio reads it before it answers, and refuses a payload over the link's
 * limit. It reads the shipped documents a name points at, a screen's file and the design project
 * it is in, and writes nothing.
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
  /**
   * A screen to open in the pair: a screen spec as an object or its JSON text, or the path of its
   * file. A file in a design project's `screens/` brings the blocks it places and, when no pair is
   * named, the pairing it wears in the project.
   */
  screen?: string | Document
  /** The blocks a screen given as a spec places, as the documents of their files. */
  blocks?: Document[]
}

export interface OpenInStudioAnswer {
  /** The link: Studio's address and the theme, or the screen and its theme, in its fragment. */
  url: string
  system: string
  palette: string
  /** The screen the link opens, by name, when it opens one. */
  screen?: string
  /** How many blocks the screen brings with it, when the link opens a screen. */
  blocks?: number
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

/** What the link-making reads: the vocabulary, the shipped documents and the project. */
export interface StudioLinkContext {
  registry: Registry
  root: string
  /** The repository being worked on, where a relative path is read; absent on a read-only server. */
  project?: string
}

/**
 * The link that opens the pair in Studio, once the theme engine admits it, or, given a `screen`,
 * the screen in its pair (`openScreen`).
 */
export async function openInStudio(
  context: StudioLinkContext,
  args: OpenInStudioArgs,
): Promise<OpenInStudioAnswer> {
  if (args.screen !== undefined) return openScreen(context, args)
  if (args.blocks !== undefined) {
    throw new StudioLinkError('`blocks` come with a `screen`: name the screen that places them.')
  }
  const { pair, notes, palette } = admitted(context, args)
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

/** The pair the arguments name, admitted by the theme engine, without a more-contrast partner. */
function admitted(context: StudioLinkContext, args: OpenInStudioArgs) {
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
  return { pair, notes, palette }
}

/* -------------------------------------------------------------------------- */
/* A screen                                                                   */
/* -------------------------------------------------------------------------- */

/** A screen read for a link: the spec, the blocks it places, and the pair it wears where known. */
interface ScreenRead {
  screen: Record<string, unknown>
  blocks: Document[]
  /** The pair a design project gives the screen, as documents; `null` outside one. */
  pair: { system: Document; palette: Document } | null
  /** Where the screen was read from, for the notes. */
  from: string | null
}

/** The design project a screen's file is in: the folder above `screens/` that holds `project.json`. */
function designProjectOf(file: string): string | null {
  const folder = dirname(file)
  if (basename(folder) !== 'screens') return null
  const project = dirname(folder)
  return existsSync(resolve(project, MANIFEST_FILE)) ? project : null
}

/** A screen a design project holds, with its blocks and the pair it wears, read as Studio reads it. */
function fromDesignProject(context: StudioLinkContext, file: string, project: string): ScreenRead {
  const folder = folderAt(context, project, '`screen`')
  const read = readFolder(folder)
  if ('faults' in read)
    throw new StudioLinkError(`the design project does not read: ${read.faults[0]?.message ?? ''}.`)
  const upgraded = upgrade(read.files)
  if ('faults' in upgraded) {
    throw new StudioLinkError(
      `the design project does not read: ${upgraded.faults[0]?.message ?? ''}.`,
    )
  }
  const opened = fromFiles(upgraded.files, context.registry)
  if ('faults' in opened) {
    const fault = opened.faults[0]
    throw new StudioLinkError(
      `the design project has a fault, so no link was made: ${fault?.file ?? ''} ${fault?.path ?? ''}: ${fault?.message ?? ''}. ` +
        'Check it with `check_project`.',
    )
  }
  const held = opened.project
  // The screen the file holds: by its id, else by its name, else by the file its name gives.
  const path = `screens/${basename(file)}`
  let document: Record<string, unknown> = {}
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'))
    if (isDocument(parsed)) document = parsed
  } catch {
    // A file the project read is JSON; one it did not read is found by its path below.
  }
  const screens = Object.values(held.screens)
  const screen =
    screens.find((candidate) => candidate.id === document['id']) ??
    screens.find((candidate) => candidate.name === document['name']) ??
    screens.find((candidate) => screenFile(candidate) === path)
  if (screen === undefined) {
    throw new StudioLinkError(`the design project holds no screen in ${path}.`)
  }
  const pairing = pairingOf(held, screen)
  const blocks = blocksPlacedBy(held, screen.root).flatMap((id) => {
    const block = held.blocks[id]
    return block === undefined ? [] : [block as unknown as Document]
  })
  return {
    screen: screen as unknown as Record<string, unknown>,
    blocks,
    pair: {
      system: held.systems[pairing.system] as unknown as Document,
      palette: held.palettes[pairing.palette] as unknown as Document,
    },
    from: folder.shown,
  }
}

/** The screen the arguments name, from a document, its JSON text, or its file. */
function screenOf(context: StudioLinkContext, args: OpenInStudioArgs): ScreenRead {
  const given = args.screen as string | Document
  const blocks = args.blocks ?? []
  if (isDocument(given)) return { screen: given, blocks, pair: null, from: null }
  const text = given.trim()
  if (text.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(text)
      if (isDocument(parsed)) return { screen: parsed, blocks, pair: null, from: null }
    } catch (error) {
      throw new StudioLinkError(
        `\`screen\` is not JSON: ${error instanceof Error ? error.message : String(error)}.`,
      )
    }
    throw new StudioLinkError('`screen` is a screen spec, an object.')
  }
  let file: string
  try {
    file = folderAt(context, text, '`screen`').full
  } catch (error) {
    if (error instanceof ProjectFolderError) throw new StudioLinkError(error.message)
    throw error
  }
  if (!existsSync(file) || !statSync(file).isFile()) {
    throw new StudioLinkError(
      `there is no file ${text}: \`screen\` is a spec, its JSON, or the path of its file.`,
    )
  }
  const project = designProjectOf(file)
  if (project !== null) {
    if (args.blocks !== undefined) {
      throw new StudioLinkError(
        'a screen of a design project brings its own blocks, so leave `blocks` out.',
      )
    }
    return fromDesignProject(context, file, project)
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    throw new StudioLinkError(
      `${text} is not JSON: ${error instanceof Error ? error.message : String(error)}.`,
    )
  }
  if (!isDocument(parsed)) throw new StudioLinkError(`${text} holds no screen spec.`)
  return { screen: parsed, blocks, pair: null, from: null }
}

/**
 * The link that opens one screen in Studio, with the blocks it places and the pair it is drawn
 * in. The pair is the one the arguments name; else, for a screen of a design project, the pairing
 * it wears there; else the project's own, as `render_screen` finds it. A screen that names an
 * asset is refused, because a link carries none, and so is one Studio would refuse to open.
 */
export async function openScreen(
  context: StudioLinkContext,
  args: OpenInStudioArgs,
): Promise<OpenInStudioAnswer> {
  const read = screenOf(context, args)
  const notes: string[] = []
  const named =
    args.system !== undefined || args.palette !== undefined || args.proposal !== undefined
  let pairArgs: OpenInStudioArgs = args
  if (!named) {
    if (read.pair !== null) {
      pairArgs = { system: read.pair.system, palette: read.pair.palette }
      notes.push(`The screen wears the pairing it wears in the design project ${read.from ?? ''}.`)
    } else {
      const own = context.project === undefined ? null : projectPairing(context.project)
      if (own === null) {
        throw new StudioLinkError(
          'name the system the screen is drawn in: `system` and `palette`, or a `proposal`. The ' +
            'project names none, in a Vite config’s `polymorphTheme` call or in polymorph.json.',
        )
      }
      pairArgs = { system: own.system, palette: own.palette }
      notes.push(`The screen wears the project’s own pairing, as ${own.from} names it.`)
    }
  }
  const { pair, notes: pairNotes, palette } = admitted(context, pairArgs)
  notes.push(...pairNotes)
  if (namedAssets(read.screen).length > 0 || namedAssets(read.blocks).length > 0) {
    throw new StudioLinkError(
      'the screen names an image or an icon of its project, and a link carries no files. Open ' +
        'the design project in Studio instead.',
    )
  }
  const system = pair.system as unknown as System
  const paletteDocument = palette as unknown as Palette
  const screen = {
    ...read.screen,
    theme: { system: system.name, palette: paletteDocument.name },
  } as unknown as Screen
  const payload: LinkPayload = {
    kind: 'screen',
    screen,
    blocks: read.blocks as unknown as Block[],
    theme: { system, palette: paletteDocument },
  }
  const encoded = await encodeLink(payload)
  if ('fault' in encoded) throw new StudioLinkError(`the link is too long: ${encoded.fault}.`)
  // The screen is read back as Studio reads it, so a link the tool answers with always opens.
  const back = await decodeLink(encoded.text, context.registry)
  if ('faults' in back) {
    throw new StudioLinkError(
      'Studio would refuse the screen, so no link was made: ' +
        `${back.faults
          .slice(0, 5)
          .map((fault) => `${fault.path}: ${fault.message}`)
          .join('; ')}${back.faults.length > 5 ? `; and ${back.faults.length - 5} more` : ''}.`,
    )
  }
  return {
    url: `${STUDIO_URL}${OPEN_PREFIX}${encoded.text}`,
    system: system.name,
    palette: paletteDocument.name,
    screen: String(read.screen['name'] ?? ''),
    blocks: read.blocks.length,
    size: encoded.text.length,
    limit: LINK_LIMIT,
    notes,
    next:
      'Give the link to the designer. Studio asks before it adds the screen, its blocks and its ' +
      'theme to the project they have open, or starts a project with them.',
  }
}
