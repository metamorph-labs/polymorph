import { z } from 'zod'

import type { IconDrawing } from './brand'
import { ICON_ROLES } from './roles'

/**
 * `@polymorph/engine/icons`: a product's brand icon declaration, compiled at build time.
 *
 * A declaration is a JSON document with SVG files beside it:
 *
 * ```json
 * { "roles": { "delete": "icons/trash.svg" }, "icons": { "damson": "icons/damson.svg" } }
 * ```
 *
 * `roles` replaces the drawing of house roles, and `icons` adds names of the brand's own. This
 * module reads the declaration, normalises each SVG into the drawing every glyph gateway draws
 * (`IconDrawing`), and writes the module that registers them (`defineIcons`) and the types that
 * make each own name an `IconRole`. The Vite plugin (`@polymorph/engine/vite`) and
 * `polymorph icons` both run it.
 *
 * The normalisation is the check that holds a brand's drawings to `design/icons.md`: one
 * `<svg>` on the 24 by 24 grid, drawn with `path`, `circle`, `ellipse`, `rect`, `line`,
 * `polyline` and `polygon`, painted only `currentColor` or `none`, with no transform, style,
 * class, script, reused shape, picture or text. A drawing that passes is drawn in the gateway's
 * own `<svg>`, so its size, stroke width and colour are the theme's.
 *
 * It is string work only: the caller reads the files, so the module runs in a build, a script
 * or a test alike, and no fault throws. Each fault names the file, what is wrong and the fix.
 */

/** The shape of a declaration. Paths are relative to the declaration. */
export const ICON_DECLARATION = z.strictObject({
  $schema: z.string().optional(),
  roles: z.record(z.string(), z.string()).optional(),
  icons: z.record(z.string(), z.string()).optional(),
})

export type IconDeclaration = z.infer<typeof ICON_DECLARATION>

/** One fault: the file it is in, and the sentence that says what is wrong and how to fix it. */
export interface IconFault {
  readonly file: string
  readonly message: string
}

/** What a declaration compiles to. */
export interface CompiledIcons {
  /** Every drawing that normalised, by role or name. */
  readonly drawings: Readonly<Record<string, IconDrawing>>
  /** The brand's own names, from `icons`, sorted. */
  readonly names: readonly string[]
  /** Every SVG file the declaration names, joined to the declaration's directory. */
  readonly files: readonly string[]
  /** Empty when the declaration compiled cleanly. */
  readonly faults: readonly IconFault[]
}

/** A brand's own icon name: lower-case words joined by hyphens. */
const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

const HOUSE_ROLES: ReadonlySet<string> = new Set(ICON_ROLES)

/**
 * Compiles a declaration. `declaration.file` is its path, which faults name and which the SVG
 * paths are joined to; `declaration.text` is its contents, or `null` when it is missing. `read`
 * returns a file's contents, or `null` when it is missing.
 */
export function compileIcons(
  declaration: { readonly file: string; readonly text: string | null },
  read: (file: string) => string | null,
): CompiledIcons {
  const { file } = declaration
  const faults: IconFault[] = []
  const drawings: Record<string, IconDrawing> = {}
  const files: string[] = []
  const fault = (where: string, message: string) => faults.push({ file: where, message })
  const empty = () => ({ drawings, names: [], files, faults })

  if (declaration.text === null) {
    fault(file, 'the declaration is missing. Write it there, or name the path it is at.')
    return empty()
  }
  let json: unknown
  try {
    json = JSON.parse(declaration.text)
  } catch (error) {
    fault(
      file,
      `it is not JSON (${(error as Error).message}). Write it as one object with "roles" and "icons".`,
    )
    return empty()
  }
  const parsed = ICON_DECLARATION.safeParse(json)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) fault(file, shapeFault(issue))
    return empty()
  }

  const directory = file.replace(/[^/\\]*$/, '')
  const load = (key: string, path: string) => {
    if (!/\.svg$/i.test(path)) {
      fault(
        file,
        `${key} names "${path}", which is not an SVG file. Name the .svg file that draws it.`,
      )
      return
    }
    const svg = join(directory, path)
    files.push(svg)
    let text: string | null
    try {
      text = read(svg)
    } catch {
      text = null
    }
    if (text === null) {
      fault(
        svg,
        `the file is missing, and ${key} in ${file} names it. Add it, or correct the path, which is relative to the declaration.`,
      )
      return
    }
    const normalised = normaliseSvg(text)
    for (const message of normalised.faults) fault(svg, message)
    if (normalised.faults.length === 0) drawings[keyName(key)] = normalised.drawing
  }

  for (const [role, path] of Object.entries(parsed.data.roles ?? {})) {
    if (!HOUSE_ROLES.has(role)) {
      fault(
        file,
        `roles.${role} is not an icon role, so nothing would draw it. Name a role the system card lists, or move it under "icons" as a name of the brand's own.`,
      )
      continue
    }
    load(`roles.${role}`, path)
  }
  const names: string[] = []
  for (const [name, path] of Object.entries(parsed.data.icons ?? {})) {
    if (HOUSE_ROLES.has(name)) {
      fault(
        file,
        `icons.${name} is a house role, so its drawing is declared under "roles". Move it there.`,
      )
      continue
    }
    if (!NAME.test(name)) {
      fault(
        file,
        `icons.${name} is not a lower-case name. Name it in lower-case words joined by hyphens, such as "damson" or "damson-leaf".`,
      )
      continue
    }
    names.push(name)
    load(`icons.${name}`, path)
  }

  return { drawings, names: names.sort(), files, faults }
}

/** `roles.delete` -> `delete`. */
const keyName = (key: string) => key.slice(key.indexOf('.') + 1)

/** A relative path joined to a directory written with its trailing separator, `.` and `..` resolved. */
function join(directory: string, path: string): string {
  if (/^([a-z]:)?[/\\]/i.test(path)) return path
  const parts = `${directory}${path}`.split(/[/\\]/)
  const out: string[] = []
  for (const [index, part] of parts.entries()) {
    if (part === '.' || (part === '' && index > 0 && index < parts.length - 1)) continue
    if (
      part === '..' &&
      out.length > 0 &&
      out[out.length - 1] !== '..' &&
      out[out.length - 1] !== ''
    )
      out.pop()
    else out.push(part)
  }
  return out.join('/')
}

/** A schema issue, as a sentence about the declaration. */
function shapeFault(issue: z.ZodError['issues'][number]): string {
  const [section, key] = issue.path.map(String)
  if (issue.code === 'unrecognized_keys') {
    return `${issue.keys.map((name) => `"${name}"`).join(' and ')} ${issue.keys.length === 1 ? 'is not a key' : 'are not keys'} of an icon declaration. Declare a house role's drawing under "roles", and a name of the brand's own under "icons".`
  }
  if (section === undefined) {
    return 'it is not a JSON object. Write it as one object with "roles" and "icons".'
  }
  if (key === undefined) {
    return `"${section}" is not an object. Write it as an object from each name to the path of its SVG file.`
  }
  return `${section}.${key} is not a path. Write the path of its SVG file, relative to the declaration, as a string.`
}

/* -------------------------------------------------------------------------- */
/* The SVG normaliser                                                          */
/* -------------------------------------------------------------------------- */

/** The shapes a drawing may hold, each with the attributes that give its geometry. */
const GEOMETRY: Readonly<Record<string, readonly string[]>> = {
  path: ['d'],
  circle: ['cx', 'cy', 'r'],
  ellipse: ['cx', 'cy', 'rx', 'ry'],
  rect: ['x', 'y', 'width', 'height', 'rx', 'ry'],
  line: ['x1', 'y1', 'x2', 'y2'],
  polyline: ['points'],
  polygon: ['points'],
}

/** The geometry without which a shape draws nothing. */
const REQUIRED: Readonly<Record<string, readonly string[]>> = {
  path: ['d'],
  circle: ['r'],
  ellipse: ['rx', 'ry'],
  rect: ['width', 'height'],
  line: [],
  polyline: ['points'],
  polygon: ['points'],
}

/** Elements that carry no drawing, which are left out: a name, a description, an editor's data. */
const SKIPPED = new Set(['title', 'desc', 'metadata'])

/** Why an element a drawing may not hold is refused, and the fix. */
const REFUSED: Readonly<Record<string, string>> = {
  defs: 'which holds shapes for reuse that the gateway does not draw. Expand each reused shape into the drawing, and save again.',
  symbol:
    'which holds shapes for reuse that the gateway does not draw. Expand each reused shape into the drawing, and save again.',
  use: 'which reuses a shape the gateway does not draw. Expand it into the drawing (unlink it in the editor), and save again.',
  image: 'and an icon is drawn in strokes and shapes, not a picture. Trace it as paths.',
  text: 'which draws in whatever font the page has. Convert the text to outlines, and save again.',
  script: 'and an icon runs no script. Remove it.',
  style:
    'and an icon takes its paint from attributes. Remove it, and write fill and stroke on the shapes.',
  svg: 'and an icon is one flat drawing. Ungroup it into the one <svg>, and save again.',
}

/** The paint a shape inherits from the gateway's `<svg>`, which is left unwritten. */
const GATEWAY_PAINT: Readonly<Record<Paint, string>> = {
  fill: 'none',
  stroke: 'currentColor',
  'fill-rule': 'nonzero',
  'clip-rule': 'nonzero',
}

/**
 * What SVG paints a shape with where its file states nothing: filled, with no stroke. The walk
 * starts here and not at the gateway's paint, so a file is drawn as an SVG viewer draws it: a
 * shape whose file never names a fill is filled, in the colour of the text, and it takes no
 * stroke until the file gives it one.
 */
const SVG_PAINT: Readonly<Record<Paint, string>> = {
  fill: 'currentColor',
  stroke: 'none',
  'fill-rule': 'nonzero',
  'clip-rule': 'nonzero',
}

type Paint = 'fill' | 'stroke' | 'fill-rule' | 'clip-rule'
const PAINT_NAMES: readonly Paint[] = ['fill', 'stroke', 'fill-rule', 'clip-rule']

interface Element {
  readonly name: string
  readonly attributes: readonly (readonly [string, string])[]
  readonly children: Element[]
}

/**
 * One SVG file as a drawing, or the faults that keep it from being one. A clean file has no
 * faults and a drawing of at least one shape.
 */
export function normaliseSvg(text: string): { drawing: IconDrawing; faults: readonly string[] } {
  const faults: string[] = []
  const drawing: [string, Record<string, string>][] = []
  const parsed = parse(text)
  if (typeof parsed === 'string') return { drawing, faults: [parsed] }
  const roots = parsed.filter(
    (element) => !SKIPPED.has(element.name) && !element.name.includes(':'),
  )
  const [root] = roots
  if (root === undefined || root.name !== 'svg' || roots.length > 1) {
    return {
      drawing,
      faults: [
        'it holds no single <svg> element. Save the icon as an SVG file with one <svg> root.',
      ],
    }
  }

  const viewBox = root.attributes.find(([name]) => name === 'viewBox')?.[1]
  const box = viewBox
    ?.trim()
    .split(/[\s,]+/)
    .map(Number)
  if (box === undefined || box.join(' ') !== '0 0 24 24') {
    faults.push(
      `${viewBox === undefined ? 'its <svg> has no viewBox' : `its viewBox is "${viewBox}"`}, and an icon is drawn on the 24 by 24 grid. Draw it at 24 by 24, with viewBox="0 0 24 24".`,
    )
  }

  const walk = (element: Element, inherited: Readonly<Record<Paint, string>>) => {
    const paint = { ...inherited }
    const geometry: Record<string, string> = {}
    const where = element.name === 'svg' ? 'its <svg>' : `a <${element.name}>`
    for (const [name, raw] of element.attributes) {
      const value = raw.trim()
      const verdict = attributeVerdict(element.name, name, value)
      if (verdict === 'drop') continue
      if (verdict === 'paint') paint[name as Paint] = value
      else if (verdict === 'geometry') geometry[name] = value
      else faults.push(`${where} ${verdict}`)
    }
    if (element.name === 'svg' || element.name === 'g') {
      for (const child of element.children) visit(child, paint)
      return
    }
    const missing = (REQUIRED[element.name] ?? []).filter((name) => !geometry[name])
    if (missing.length > 0) {
      faults.push(
        `${where} has no ${missing.join(' or ')}, so it draws nothing. Give it one, or remove it.`,
      )
      return
    }
    for (const name of PAINT_NAMES) {
      if (paint[name] !== GATEWAY_PAINT[name]) geometry[name] = paint[name]
    }
    drawing.push([element.name, geometry])
  }

  const visit = (element: Element, paint: Readonly<Record<Paint, string>>) => {
    if (SKIPPED.has(element.name) || element.name.includes(':')) return
    if (element.name === 'g' || Object.hasOwn(GEOMETRY, element.name)) {
      walk(element, paint)
      return
    }
    const reason =
      REFUSED[element.name] ??
      'which an icon does not draw with. Draw with path, circle, ellipse, rect, line, polyline and polygon only.'
    faults.push(`it holds a <${element.name}>, ${reason}`)
  }

  walk(root, SVG_PAINT)
  if (faults.length === 0 && drawing.length === 0) {
    faults.push(
      'it draws no shape. Draw the icon with path, circle, ellipse, rect, line, polyline and polygon.',
    )
  }
  return { drawing, faults }
}

/**
 * What becomes of one attribute: kept as geometry, kept as paint, dropped because it draws
 * nothing or repeats the gateway, or refused, as the rest of a fault's sentence.
 */
function attributeVerdict(
  element: string,
  name: string,
  value: string,
): 'geometry' | 'paint' | 'drop' | string {
  const root = element === 'svg'
  if (
    name.includes(':') ||
    name === 'xmlns' ||
    name === 'id' ||
    name === 'role' ||
    name === 'focusable' ||
    name === 'pathLength' ||
    name === 'stroke-miterlimit' ||
    name.startsWith('data-') ||
    name.startsWith('aria-')
  ) {
    return 'drop'
  }
  if (/^on/i.test(name)) return `has an ${name} attribute, and an icon runs no script. Remove it.`
  if (name === 'style') {
    return 'has a style attribute. Write its paint as fill and stroke, each "currentColor" or "none".'
  }
  if (name === 'class') {
    return 'has a class, which no stylesheet of the icon reaches. Remove it, and write paint as fill and stroke.'
  }
  if (name === 'transform') {
    return 'has a transform, which the gateway does not draw. Apply it to the shapes in the editor, and save again.'
  }
  if (name === 'fill' || name === 'stroke') {
    if (value === 'none' || value === 'currentColor') return 'paint'
    return `paints ${name}="${value}", and an icon takes the colour of its text. Write ${name}="currentColor", or "none".`
  }
  if (name === 'fill-rule' || name === 'clip-rule') {
    return value === 'nonzero' || value === 'evenodd' ? 'paint' : 'drop'
  }
  if (name === 'stroke-width') {
    if (root && value === '2') return 'drop'
    return `sets stroke-width="${value}", and the theme sets every icon's stroke width. Remove it.`
  }
  if (name === 'stroke-linecap' || name === 'stroke-linejoin') {
    if (value === 'round') return 'drop'
    return `sets ${name}="${value}", and every icon's lines are drawn round. Remove it.`
  }
  if (root) {
    // The gateway draws its own `<svg>`: its size, its box and how it scales are the gateway's.
    return [
      'viewBox',
      'width',
      'height',
      'x',
      'y',
      'version',
      'baseProfile',
      'preserveAspectRatio',
      'enable-background',
      'overflow',
    ].includes(name)
      ? 'drop'
      : `has the attribute ${name}="${value}", which an icon does not draw with. Remove it.`
  }
  if (GEOMETRY[element]?.includes(name)) return 'geometry'
  return `has the attribute ${name}="${value}", which an icon does not draw with. Remove it.`
}

/** One piece of markup: a comment, a declaration, CDATA, a closing tag, an opening tag, or text. */
const MARKUP =
  /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>|<\/\s*([^\s>]+)\s*>|<([^\s/>!?]+)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*)\s*(\/?)>|[^<]+/y

const ATTRIBUTE = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g

/** The top-level elements of an SVG file, or the fault that says it is not well formed. */
function parse(text: string): Element[] | string {
  const document: Element = { name: '#document', attributes: [], children: [] }
  const open: Element[] = [document]
  let at = 0
  while (at < text.length) {
    MARKUP.lastIndex = at
    const match = MARKUP.exec(text)
    if (match === null) {
      return `it is not well-formed SVG at character ${at + 1}. Save it again from the editor as plain SVG.`
    }
    at = MARKUP.lastIndex
    const [, closing, opening, attributes, selfClosing] = match
    const current = open[open.length - 1] as Element
    if (closing !== undefined) {
      if (current === document || current.name !== closing) {
        return `it closes <${closing}> where ${current === document ? 'nothing is open' : `<${current.name}> is open`}, so it is not well-formed SVG. Save it again from the editor as plain SVG.`
      }
      open.pop()
    } else if (opening !== undefined) {
      const element: Element = {
        name: opening,
        attributes: [...(attributes ?? '').matchAll(ATTRIBUTE)].map((found) => [
          found[1] as string,
          decode(found[2] ?? found[3] ?? ''),
        ]),
        children: [],
      }
      current.children.push(element)
      if (selfClosing !== '/') open.push(element)
    }
  }
  if (open.length > 1) {
    return `<${(open[open.length - 1] as Element).name}> is never closed, so it is not well-formed SVG. Save it again from the editor as plain SVG.`
  }
  return document.children
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

/** An attribute's value with its character references written out. */
function decode(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (reference, name: string) => {
    if (!name.startsWith('#')) return ENTITIES[name] ?? reference
    const hex = name[1] === 'x' || name[1] === 'X'
    const point = parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10)
    // A number past Unicode's last code point names no character, so the reference stays as written.
    return point <= 0x10ffff ? String.fromCodePoint(point) : reference
  })
}

/* -------------------------------------------------------------------------- */
/* What a declaration is written as                                            */
/* -------------------------------------------------------------------------- */

/** The `defineIcons` call that registers the drawings, sorted by name. */
function registration(drawings: Readonly<Record<string, IconDrawing>>): string[] {
  return [
    'defineIcons({',
    ...Object.keys(drawings)
      .sort()
      .map((name) => `  ${JSON.stringify(name)}: ${JSON.stringify(drawings[name])},`),
    '})',
  ]
}

/**
 * The augmentation that makes each of the brand's own names an `IconRole`, or nothing for none.
 * It names the module the app imports the engine as, which is the one `IconRole` is read from.
 */
function augmentation(names: readonly string[], from: string): string[] {
  if (names.length === 0) return []
  return [
    `declare module ${quoted(from)} {`,
    '  interface BrandIcons {',
    ...names.map((name) => `    ${/^[a-z]\w*$/.test(name) ? name : `'${name}'`}: true`),
    '  }',
    '}',
  ]
}

/** A module specifier as a TypeScript string, in the single quotes an app's formatter writes. */
const quoted = (text: string) => `'${text.replace(/[\\']/g, '\\$&')}'`

/** A generated file's opening comment, one line for each sentence group. */
const comment = (lines: readonly string[]) => ['/**', ...lines.map((line) => ` * ${line}`), ' */']

/**
 * The module that registers the drawings as it loads, importing `defineIcons` from `from`: the
 * Vite plugin serves it as `virtual:polymorph/icons`, and `polymorph icons --format js` writes it
 * for a page with no build, which imports from its copy of `polymorph.js`.
 */
export function iconsModule(
  drawings: Readonly<Record<string, IconDrawing>>,
  from = '@polymorph/engine',
  header: readonly string[] = [],
): string {
  return [
    ...(header.length === 0 ? [] : comment(header)),
    `import { defineIcons } from ${JSON.stringify(from)}`,
    '',
    ...registration(drawings),
    '',
  ].join('\n')
}

/**
 * The TypeScript module `polymorph icons --out` writes for an app with no Vite plugin: the
 * registration, and the types that make each of the brand's own names an `IconRole`.
 */
export function iconsTypeScriptModule(
  compiled: Pick<CompiledIcons, 'drawings' | 'names'>,
  header: readonly string[],
  from = '@polymorph/engine',
): string {
  const types = augmentation(compiled.names, from)
  return [
    ...comment(header),
    `import { defineIcons } from ${quoted(from)}`,
    '',
    ...registration(compiled.drawings),
    ...(types.length === 0 ? [] : ['', ...types]),
    '',
  ].join('\n')
}

/**
 * The declaration file the Vite plugin writes beside a declaration (`icons.d.ts`): the types that
 * make each of the brand's own names an `IconRole`.
 */
export function iconsTypes(
  names: readonly string[],
  header: readonly string[],
  from = '@polymorph/engine',
): string {
  const types = augmentation(names, from)
  return [...comment(header), 'export {}', ...(types.length === 0 ? [] : ['', ...types]), ''].join(
    '\n',
  )
}

/** The faults as lines a terminal or a build error prints: `file: message`. */
export function iconFaultLines(faults: readonly IconFault[]): string[] {
  return faults.map((fault) => `${fault.file}: ${fault.message}`)
}
