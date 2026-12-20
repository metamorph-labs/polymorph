import type { IconDrawing } from '@polymorph/engine'
import { compileIcons, normaliseSvg } from '@polymorph/engine/icons'
import {
  EXTENSIONS,
  kebab,
  newId,
  sanitiseSvg,
  sizeFault,
  sniff,
  toBase64,
  type Asset,
  type AssetKind,
  type Operation,
  type Project,
  type ProjectRegistry,
  type System,
} from '@polymorph/project'
import { FONT_ROLES, fontSlot, type FontRole } from '@polymorph/theme'

/**
 * The brand's files in a project: what a file a person adds becomes, the operations that add,
 * rename and remove it, the fonts a system's slots name, and the icon declaration its icons make.
 *
 * Nothing a person opens is trusted. A file is read by its bytes as well as its name, held to the
 * size limit of its kind, and an SVG is sanitised by the core before it is kept, so the project
 * holds the clean text and the checker accepts it. An icon must also be one the icon compiler can
 * draw: one `<svg>` on the 24 by 24 grid, drawn in `currentColor`.
 */

/** A file a person picked or dropped: its name and its bytes. */
export interface PickedFile {
  name: string
  bytes: Uint8Array
}

/** What reading a file gives: the asset and the operation that adds it, or why it cannot be one. */
export type ReadAsset =
  | { ok: true; asset: Asset; op: Extract<Operation, { type: 'asset.add' }> }
  | { ok: false; fault: string }

/** The file's extension, lower case, without its dot. */
const extensionOf = (name: string): string =>
  name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : ''

/** The file's name without its extension. */
const baseOf = (name: string): string =>
  name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : name

/** The words a font's file name uses for its weight, each with the weight. */
const WEIGHT_WORDS: readonly [RegExp, number][] = [
  [/(?:hairline|thin)/, 100],
  [/(?:extra|ultra)-?light/, 200],
  [/(?:semi|demi)-?bold/, 600],
  [/(?:extra|ultra)-?bold/, 800],
  [/(?:black|heavy)/, 900],
  [/light/, 300],
  [/medium/, 500],
  [/bold/, 700],
  [/(?:regular|normal|book|roman)/, 400],
]

/** The words that say a font file holds every weight. */
const VARIABLE = /(?:variable|\[wght|[-_ ]vf$|[-_ ]vf[-_ ])/

/** The words that end a font's file name and are no part of its family. */
const STYLE_WORD =
  /^(?:variable|vf|italic|oblique|hairline|thin|extra|ultra|semi|demi|light|bold|extralight|ultralight|semibold|demibold|extrabold|ultrabold|black|heavy|medium|regular|normal|book|roman|webfont|latin|ext|subset|wght|\d+)$/i

/** The words of a file name: split at hyphens, underscores, spaces and a lower-to-upper change. */
const wordsOf = (file: string): string[] =>
  baseOf(file)
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[-_\s]+/)
    .filter((word) => word !== '')

/**
 * The weights and style a font file covers, as `@font-face` writes them, read from its name: a
 * file whose name says it is variable covers every weight, and one with no weight word is the
 * regular weight. The project keeps no weight of its own, so the name is what says it.
 */
export function faceOf(file: string): { weight: string; style: 'normal' | 'italic' } {
  const name = baseOf(file).toLowerCase()
  const style = /italic|oblique/.test(name) ? 'italic' : 'normal'
  if (VARIABLE.test(name)) return { weight: '100 900', style }
  const number = wordsOf(file).find((word) => /^[1-9]00$/.test(word))
  if (number !== undefined) return { weight: number, style }
  const found = WEIGHT_WORDS.find(([pattern]) => pattern.test(name))
  return { weight: String(found?.[1] ?? 400), style }
}

/**
 * The family a font file's name suggests: its words, less the weight and style words it ends
 * with, each starting with a capital.
 */
export function familyOf(file: string): string {
  const words = wordsOf(file)
  while (words.length > 0 && STYLE_WORD.test(words[words.length - 1]!)) words.pop()
  const family = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
  return family === '' ? 'Brand' : family
}

/** A name for a file of `kind` that no other asset of the kind has, keeping its extension. */
function freeFile(project: Project, kind: AssetKind, base: string, extension: string): string {
  const taken = new Set(
    Object.values(project.assets)
      .filter((asset) => asset.kind === kind)
      .map((asset) => asset.file),
  )
  const stem = kebab(base) === '' ? kind : kebab(base)
  for (let count = 1; ; count += 1) {
    const file = `${count === 1 ? stem : `${stem}-${String(count)}`}.${extension}`
    if (!taken.has(file)) return file
  }
}

/** A name for an icon that no other icon has: lower kebab case, starting with a letter. */
export function freeIconName(project: Project, wanted: string, except?: string): string {
  const taken = new Set(
    Object.values(project.assets)
      .filter((asset) => asset.kind === 'icon' && asset.id !== except)
      .map((asset) => asset.name),
  )
  const stem = kebab(wanted).replace(/^[^a-z]+/, '') || 'icon'
  for (let count = 1; ; count += 1) {
    const name = count === 1 ? stem : `${stem}-${String(count)}`
    if (!taken.has(name)) return name
  }
}

/** The SVG's text, or `null` when its bytes are not UTF-8. */
function svgText(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

const KIND_WORDS: Record<AssetKind, string> = { font: 'a font', icon: 'an icon', image: 'an image' }

/**
 * Reads a file a person added as an asset of `kind`, or says in plain words why it cannot be one.
 * `id` is for the tests, which need the same id each time.
 */
export function readAsset(
  project: Project,
  kind: AssetKind,
  picked: PickedFile,
  { id = newId('asset'), shareable }: { id?: string; shareable?: boolean } = {},
): ReadAsset {
  const extension = extensionOf(picked.name)
  const type = Object.hasOwn(EXTENSIONS[kind], extension) ? EXTENSIONS[kind][extension] : undefined
  if (type === undefined) {
    const allowed = Object.keys(EXTENSIONS[kind]).map((each) => `.${each}`)
    return {
      ok: false,
      fault: `${picked.name} is not ${KIND_WORDS[kind]} file. Add a ${allowed.join(', ')} file.`,
    }
  }
  const size = sizeFault(kind, picked.bytes.length)
  if (size !== null) {
    const said = size.charAt(0).toUpperCase() + size.slice(1)
    return { ok: false, fault: `${picked.name} is too large. ${said}.` }
  }
  const sniffed = sniff(picked.bytes)
  if (sniffed !== type) {
    return {
      ok: false,
      fault: `${picked.name} is named .${extension}, and what is inside it is ${sniffed === null ? 'not a file Studio can use' : `a ${sniffed} file`}.`,
    }
  }
  let bytes = picked.bytes
  if (type === 'svg') {
    const text = svgText(bytes)
    if (text === null) return { ok: false, fault: `${picked.name} is not text Studio can read.` }
    const clean = sanitiseSvg(text)
    if (!clean.ok) return { ok: false, fault: `${picked.name} cannot be used: ${clean.fault}.` }
    if (kind === 'icon') {
      const drawn = normaliseSvg(clean.text)
      if (drawn.faults.length > 0) {
        return { ok: false, fault: `${picked.name} cannot be an icon: ${drawn.faults.join(' ')}` }
      }
    }
    bytes = new TextEncoder().encode(clean.text)
  }
  const base = baseOf(picked.name)
  const asset: Asset = {
    id,
    kind,
    name: kind === 'icon' ? freeIconName(project, base) : base,
    file: freeFile(project, kind, base, extension),
  }
  if (kind === 'font') {
    asset.family = familyOf(picked.name)
    if (shareable !== undefined) asset.shareable = shareable
  }
  return { ok: true, asset, op: { type: 'asset.add', asset, data: toBase64(bytes) } }
}

/** The screens and blocks that name an asset, by their names. */
export function usersOf(project: Project, id: string): string[] {
  const names = (root: unknown): boolean => JSON.stringify(root).includes(`"$asset":"${id}"`)
  return [
    ...Object.values(project.screens)
      .filter((screen) => names(screen.root))
      .map((screen) => screen.name),
    ...Object.values(project.blocks)
      .filter((block) => names(block.root))
      .map((block) => block.name),
  ]
}

/**
 * The operations that change an asset's entry and keep its bytes: it is removed and added again
 * under the same id, in one step. The core refuses the removal of an asset a screen names, so this
 * is for an asset no screen names.
 */
export function replaceEntry(project: Project, asset: Asset): Operation[] {
  const bytes = project.files[asset.id]
  if (bytes === undefined) return []
  return [
    { type: 'asset.remove', id: asset.id },
    { type: 'asset.add', asset, data: toBase64(bytes) },
  ]
}

/* -------------------------------------------------------------------------- */
/* Fonts                                                                      */
/* -------------------------------------------------------------------------- */

/** The font slots a person sets, each with its plain name. */
export const FONT_SLOTS: readonly { role: FontRole; label: string; hint: string }[] = [
  { role: 'body', label: 'Body text', hint: 'Paragraphs, labels and controls' },
  { role: 'heading', label: 'Headings', hint: 'Page and section titles' },
  { role: 'display', label: 'Display', hint: 'Large numbers and hero titles' },
  { role: 'mono', label: 'Code and numbers', hint: 'Code and figures that line up' },
]

/** The family each font slot of a system names. */
export function slotFamilies(system: System): Record<FontRole, string> {
  return Object.fromEntries(
    FONT_ROLES.map((role) => [role, fontSlot(system.fonts, role).family]),
  ) as Record<FontRole, string>
}

/** The slots of a system that name a family, by their plain names. */
export function slotsUsing(system: System, family: string): string[] {
  const families = slotFamilies(system)
  return FONT_SLOTS.filter((slot) => families[slot.role] === family).map((slot) => slot.label)
}

/**
 * The operation that sets a system's font slot to a family. The slot keeps its fallback class and
 * style, and drops the metrics measured for the family it had.
 */
export function setSlot(system: System, role: FontRole, family: string): Operation {
  const { metrics: _metrics, ...kept } = fontSlot(system.fonts, role)
  return {
    type: 'system.set',
    name: system.name,
    path: ['fonts', role],
    value: { ...kept, family },
  }
}

/** The project's font files a system's slots name, each with the face its name says. */
export function systemFontFiles(
  project: Pick<Project, 'assets' | 'files'>,
  system: System,
): { asset: Asset; bytes: Uint8Array; weight: string; style: 'normal' | 'italic' }[] {
  const families = new Set(Object.values(slotFamilies(system)))
  return Object.values(project.assets)
    .filter((asset) => asset.kind === 'font' && families.has(asset.family ?? ''))
    .flatMap((asset) => {
      const bytes = project.files[asset.id]
      return bytes === undefined ? [] : [{ asset, bytes, ...faceOf(asset.file) }]
    })
    .sort((a, b) => a.asset.file.localeCompare(b.asset.file))
}

/* -------------------------------------------------------------------------- */
/* Icons                                                                      */
/* -------------------------------------------------------------------------- */

/** The house icon roles a vocabulary names. */
export const houseRoles = (registry: ProjectRegistry): Set<string> =>
  new Set(registry.icons.roles.map((role) => role.name))

/**
 * The project's icon declaration, as `polymorph icons` reads it beside a theme: an icon named as
 * a house role draws that role everywhere, and any other is an icon of the product's own. Its
 * paths are relative to the declaration, which sits beside an `icons/` folder.
 */
export function iconDeclaration(
  project: Pick<Project, 'assets'>,
  registry: ProjectRegistry,
): { roles: Record<string, string>; icons: Record<string, string> } {
  const house = houseRoles(registry)
  const roles: Record<string, string> = {}
  const icons: Record<string, string> = {}
  const sorted = Object.values(project.assets)
    .filter((asset) => asset.kind === 'icon')
    .sort((a, b) => a.name.localeCompare(b.name))
  for (const asset of sorted) {
    const path = `icons/${asset.file}`
    if (house.has(asset.name)) roles[asset.name] = path
    else icons[asset.name] = path
  }
  return { roles, icons }
}

/**
 * The project's icons as drawings, by role or name, compiled from its declaration as the build
 * compiles one, and the faults of any that do not compile.
 */
export function projectIcons(
  project: Pick<Project, 'assets' | 'files'>,
  registry: ProjectRegistry,
): { drawings: Record<string, IconDrawing>; faults: string[] } {
  const texts = new Map<string, string>()
  for (const asset of Object.values(project.assets)) {
    if (asset.kind !== 'icon') continue
    const bytes = project.files[asset.id]
    const text = bytes === undefined ? null : svgText(bytes)
    if (text !== null) texts.set(`icons/${asset.file}`, text)
  }
  const compiled = compileIcons(
    { file: 'icons.json', text: JSON.stringify(iconDeclaration(project, registry)) },
    (file) => texts.get(file) ?? null,
  )
  return {
    drawings: { ...compiled.drawings },
    faults: compiled.faults.map((fault) => `${fault.file}: ${fault.message}`),
  }
}
