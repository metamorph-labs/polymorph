import {
  emitTokenDocument,
  type ResolvedTheme,
  type TokenColor,
  type TokenDocument,
  type TokenShadow,
} from '@polymorph/theme'

/**
 * A pairing's tokens as a Design Tokens Community Group file (`tokens.json`), in the format's
 * 2025.10 draft: each token an object with `$value` and a `$type` it states or its group states,
 * groups nested by the dots of the token's name, and a token that is another token written as an
 * alias (`"{radius.md}"`). Design tools and token pipelines read this format.
 *
 * It is written from the engine's token document (`emitTokenDocument`), the same values every
 * platform's sources are written from. The system's own density and motion are the ones written.
 * The colours are written once for each mode, under `light` and `dark`, because the format has no
 * modes of its own. What the format has no type for, such as where the focus ring sits, is kept
 * under `$extensions` with the reverse domain `dev.polymorph`.
 *
 * `checkDesignTokens` reads a file as the format says a tool reads it, and names each fault.
 */

/** The extension key this file's own data is kept under. */
export const EXTENSION = 'dev.polymorph'

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }
type Group = { [key: string]: Json }

const round = (value: number, places = 4) => {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

/** A colour as the format writes it: sRGB components from 0 to 1, its alpha and its hex. */
function color(value: TokenColor): Group {
  return {
    colorSpace: 'srgb',
    components: [value.r, value.g, value.b].map((channel) => round(channel / 255, 6)),
    alpha: round(value.alpha),
    hex: `#${[value.r, value.g, value.b].map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`,
  }
}

const px = (value: number): Group => ({ value: round(value), unit: 'px' })
const ms = (value: number): Group => ({ value: round(value), unit: 'ms' })

/** The generic family each fallback class ends a family list with. */
const GENERIC: Record<string, string> = { sans: 'sans-serif', serif: 'serif', mono: 'monospace' }

/** Puts a token at a dotted path, making the groups on the way. A path that is a group too keeps the token as its `$root`. */
function put(tree: Group, path: string, token: Group): void {
  const names = path.split('.')
  let group = tree
  for (const name of names.slice(0, -1)) {
    const next = group[name]
    if (next === undefined) {
      group[name] = {}
    } else if (typeof next === 'object' && next !== null && '$value' in (next as Group)) {
      group[name] = { $root: next }
    }
    group = group[name] as Group
  }
  const last = names.at(-1) as string
  const held = group[last]
  if (
    held !== undefined &&
    typeof held === 'object' &&
    held !== null &&
    !('$value' in (held as Group))
  ) {
    ;(held as Group).$root = token
  } else {
    group[last] = token
  }
}

const token = ($type: string, $value: Json): Group => ({ $type, $value })

/** An alias to a token at a dotted path. */
const alias = (path: string) => `{${path}}`

/** A shadow's layers as the format writes them; a shadow with none is one clear layer. */
function shadow(value: TokenShadow, colours?: (ref: string, layer: TokenColor) => Json): Json {
  const layers = value.layers.map((layer) => ({
    color:
      'ref' in layer.color && colours !== undefined
        ? colours(layer.color.ref as string, layer.color)
        : color(layer.color),
    offsetX: px(layer.x),
    offsetY: px(layer.y),
    blur: px(layer.blur),
    spread: px(layer.spread),
    inset: layer.inset,
  }))
  if (layers.length > 0) return layers
  return [
    {
      color: color({ hex: '', alpha: 0, r: 0, g: 0, b: 0 }),
      offsetX: px(0),
      offsetY: px(0),
      blur: px(0),
      spread: px(0),
      inset: false,
    },
  ]
}

const sameColor = (a: TokenColor, b: TokenColor) => a.hex === b.hex && a.alpha === b.alpha

/** The DTCG file of a resolved pairing. Its keys are in a fixed order, so the same pairing writes the same file. */
export function designTokens(theme: ResolvedTheme): Group {
  const doc: TokenDocument = emitTokenDocument(theme, { platform: 'web' })
  const density = doc.pairing.axes.density
  const motion = doc.pairing.axes.motionTemperament
  const tree: Group = {
    $description: `The design tokens of the ${doc.pairing.system} system with the ${doc.pairing.palette} palette.`,
  }
  const settings: Group = {}

  // Fonts: each slot's family, then its generic fallback.
  for (const [role, font] of Object.entries(doc.fonts)) {
    put(
      tree,
      `font.${role}`,
      token('fontFamily', [font.family, GENERIC[font.fallback] ?? 'sans-serif']),
    )
  }

  // What holds in every mode and density.
  const invariant = doc.invariant as unknown as Record<string, unknown>
  for (const [key, value] of Object.entries(invariant)) {
    const [head, step, field] = key.split('.')
    if ((head === 'text' || head === 'display') && field !== undefined && step !== 'label') {
      const sizeKey = `${head}.${step}.size`
      const size = (invariant[sizeKey] as { value: number }).value
      if (field === 'size') put(tree, key, token('dimension', { value: round(size), unit: 'rem' }))
      else if (field === 'lineHeight' || field === 'opsz')
        put(tree, key, token('number', value as number))
      else if (field === 'weight') put(tree, key, token('fontWeight', value as number))
      else if (field === 'family') {
        put(tree, key, token('fontFamily', alias((value as { ref: string }).ref)))
      } else if (field === 'tracking') {
        // The format measures a dimension in px or rem, so a tracking in em is written in rem at
        // its step's size.
        const em = (value as { value: number }).value
        put(tree, key, token('dimension', { value: round(em * size, 5), unit: 'rem' }))
      } else settings[key] = value as Json
      continue
    }
    if (key === 'text.label.weight') {
      put(tree, key, token('fontWeight', value as number))
    } else if (head === 'radius') {
      const ref = (value as { ref?: string }).ref
      put(
        tree,
        key,
        ref === undefined
          ? token('dimension', px((value as { value: number }).value))
          : token('dimension', alias(ref)),
      )
    } else if (head === 'shadow') {
      const ref = (value as { ref?: string }).ref
      put(tree, key, token('shadow', ref === undefined ? shadow(value as TokenShadow) : alias(ref)))
    } else if (
      key === 'material.blur' ||
      key === 'border.width' ||
      key === 'focus.width' ||
      key === 'focus.offset' ||
      key.startsWith('icon.size.')
    ) {
      put(tree, key, token('dimension', px((value as { value: number }).value)))
    } else if (key === 'material.saturate' || key.startsWith('icon.stroke.') || head === 'z') {
      put(tree, key, token('number', value as number))
    } else {
      settings[key] = value as Json
    }
  }

  // The system's density: its space, control heights, hit target and insets.
  for (const [key, value] of Object.entries(
    doc.density[density] as Record<string, { value: number; ref?: string }>,
  )) {
    put(tree, key, token('dimension', value.ref === undefined ? px(value.value) : alias(value.ref)))
  }

  // The system's motion.
  for (const [key, value] of Object.entries(doc.motion[motion] as Record<string, unknown>)) {
    if (
      key.startsWith('motion.duration.') ||
      key.startsWith('motion.ambient.') ||
      key.startsWith('motion.stagger.')
    ) {
      put(tree, key, token('duration', ms(value as number)))
    } else if (key.startsWith('motion.easing.')) {
      const curve = value as { x1: number; y1: number; x2: number; y2: number }
      put(
        tree,
        key,
        token(
          'cubicBezier',
          [curve.x1, curve.y1, curve.x2, curve.y2].map((each) => round(each)),
        ),
      )
    } else if (key.startsWith('motion.spring.')) {
      const spring = value as Record<string, number>
      for (const field of ['stiffness', 'damping', 'mass', 'dampingRatio']) {
        put(tree, `${key}.${field}`, token('number', round(spring[field] as number)))
      }
    } else {
      put(tree, key, token('number', value as number))
    }
  }

  // Each mode's colours, gradients, chart series, glows, shell surfaces and material.
  for (const mode of ['light', 'dark'] as const) {
    const set = doc.mode[mode]
    const roles = set.color as Record<string, TokenColor>
    const colours = (ref: string, value: TokenColor): Json =>
      roles[ref] !== undefined && sameColor(roles[ref], value)
        ? alias(`${mode}.color.${ref}`)
        : color(value)
    for (const [role, value] of Object.entries(roles))
      put(tree, `${mode}.color.${role}`, token('color', color(value)))
    for (const [role, value] of Object.entries(set.gradient)) {
      const gradient = token(
        'gradient',
        value.stops.map((stop) => ({ color: color(stop.color), position: round(stop.at) })),
      )
      gradient.$extensions = { [EXTENSION]: { angle: value.angle, solid: value.solid } }
      put(tree, `${mode}.gradient.${role}`, gradient)
    }
    for (const [role, value] of Object.entries(set.chart))
      put(tree, `${mode}.${role}`, token('color', color(value)))
    for (const [role, value] of Object.entries(set.glow))
      put(tree, `${mode}.${role}`, token('shadow', shadow(value, colours)))
    for (const [role, value] of Object.entries(set.shell)) {
      put(tree, `${mode}.${role}`, token('color', colours(value.ref, value)))
    }
    put(tree, `${mode}.material.surface`, token('color', color(set.materialSurface)))
  }

  // A member's own step for a decision: an alias to the step the exception names.
  for (const exception of doc.exceptions) {
    const type = exception.token.startsWith('shadow.') ? 'shadow' : 'dimension'
    const path = `member.${exception.member}.${exception.token}`
    const member = token(type, alias(exception.value.ref))
    put(tree, path, member)
  }

  tree.$extensions = {
    [EXTENSION]: {
      format: doc.format,
      system: doc.pairing.system,
      palette: doc.pairing.palette,
      density,
      motion,
      settings,
    },
  }
  return tree
}

/* -------------------------------------------------------------------------- */
/* Reading a file as the format says                                          */
/* -------------------------------------------------------------------------- */

/** The types the format defines. */
export const DTCG_TYPES = [
  'color',
  'dimension',
  'fontFamily',
  'fontWeight',
  'duration',
  'cubicBezier',
  'number',
  'strokeStyle',
  'border',
  'transition',
  'shadow',
  'gradient',
  'typography',
] as const

const TOKEN_KEYS = new Set(['$value', '$type', '$description', '$extensions', '$deprecated'])
const GROUP_KEYS = new Set([
  '$type',
  '$description',
  '$extensions',
  '$deprecated',
  '$root',
  '$extends',
])
const WEIGHT_WORDS = new Set([
  'thin',
  'hairline',
  'extra-light',
  'ultra-light',
  'light',
  'normal',
  'regular',
  'book',
  'medium',
  'semi-bold',
  'demi-bold',
  'bold',
  'extra-bold',
  'ultra-bold',
  'black',
  'heavy',
  'extra-black',
  'ultra-black',
])

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isAlias = (value: unknown): value is string =>
  typeof value === 'string' && /^\{[^{}]+\}$/.test(value)

interface Found {
  path: string
  type: string | undefined
  value: unknown
}

/**
 * The faults of a file read as the format's 2025.10 draft reads it: each name, each token's type
 * (its own or its nearest group's), each value against its type, and each alias, which must reach
 * a token of the same type with no cycle on the way. An empty list is a file the format accepts.
 */
export function checkDesignTokens(file: unknown): string[] {
  const faults: string[] = []
  const tokens = new Map<string, Found>()
  if (!isObject(file)) return ['the file is a JSON object of groups and tokens']

  const walk = (node: Record<string, unknown>, path: string[], inherited: string | undefined) => {
    const isToken = Object.hasOwn(node, '$value')
    const where = path.join('.') || 'the file'
    for (const key of Object.keys(node)) {
      if (key.startsWith('$')) {
        if (!(isToken ? TOKEN_KEYS : GROUP_KEYS).has(key)) {
          faults.push(`${where}: \`${key}\` is no property of a ${isToken ? 'token' : 'group'}`)
        }
        continue
      }
      if (/[{}.]/.test(key))
        faults.push(`${where}: the name \`${key}\` holds \`{\`, \`}\` or \`.\``)
    }
    const own = node.$type
    if (own !== undefined && !(DTCG_TYPES as readonly string[]).includes(own as string)) {
      faults.push(`${where}: \`${String(own)}\` is no type of the format`)
    }
    const type = (own as string | undefined) ?? inherited
    if (isToken) {
      for (const key of Object.keys(node)) {
        if (!key.startsWith('$'))
          faults.push(`${where}: a token holds no child, and this one holds \`${key}\``)
      }
      tokens.set(where, { path: where, type, value: node.$value })
      return
    }
    if (node.$root !== undefined) {
      if (!isObject(node.$root) || !Object.hasOwn(node.$root, '$value')) {
        faults.push(`${where}: \`$root\` is a token`)
      } else {
        walk(node.$root, [...path, '$root'], type)
      }
    }
    for (const [key, child] of Object.entries(node)) {
      if (key.startsWith('$')) continue
      if (!isObject(child)) {
        faults.push(`${[...path, key].join('.')}: a group or a token is an object`)
        continue
      }
      walk(child, [...path, key], type)
    }
  }
  walk(file, [], undefined)

  // The type a token has, following its aliases, or the fault on the way.
  const resolved = new Map<string, string | null>()
  const typeOf = (path: string, seen: string[]): string | null => {
    if (resolved.has(path)) return resolved.get(path) ?? null
    const found = tokens.get(path)
    if (found === undefined) return null
    if (seen.includes(path)) {
      faults.push(`${seen[0]}: its aliases go round in a circle: ${[...seen, path].join(' → ')}`)
      resolved.set(path, null)
      return null
    }
    let type: string | null = found.type ?? null
    if (isAlias(found.value)) {
      const target = targetOf(found.value)
      if (!tokens.has(target)) {
        faults.push(`${path}: \`${found.value}\` names no token`)
        resolved.set(path, null)
        return null
      }
      const theirs = typeOf(target, [...seen, path])
      if (theirs !== null && type !== null && theirs !== type) {
        faults.push(`${path}: it is a ${type}, and \`${found.value}\` is a ${theirs}`)
      }
      type = type ?? theirs
    }
    if (type === null && !isAlias(found.value))
      faults.push(`${path}: it has no type, its own or its group’s`)
    resolved.set(path, type)
    return type
  }

  /** An alias's token: a group's `$root` when the alias names a group that has one. */
  const targetOf = (value: string): string => {
    const path = value.slice(1, -1)
    if (tokens.has(path)) return path
    if (tokens.has(`${path}.$root`)) return `${path}.$root`
    return path
  }

  const subValue = (where: string, type: string, value: unknown) => {
    if (isAlias(value)) {
      const target = targetOf(value)
      if (!tokens.has(target)) {
        faults.push(`${where}: \`${value}\` names no token`)
        return
      }
      const theirs = typeOf(target, [])
      if (theirs !== null && theirs !== type)
        faults.push(`${where}: a ${type} is wanted, and \`${value}\` is a ${theirs}`)
      return
    }
    const fault = valueFault(type, value)
    if (fault !== null) faults.push(`${where}: ${fault}`)
  }

  const valueFault = (type: string, value: unknown): string | null => {
    switch (type) {
      case 'color': {
        if (!isObject(value)) return 'a colour is an object'
        if (typeof value.colorSpace !== 'string') return 'a colour names its colour space'
        const parts = value.components
        if (!Array.isArray(parts) || parts.length !== 3) return 'a colour has three components'
        if (
          value.colorSpace === 'srgb' &&
          !parts.every(
            (part) => part === 'none' || (typeof part === 'number' && part >= 0 && part <= 1),
          )
        ) {
          return 'an sRGB component is a number from 0 to 1'
        }
        if (
          value.alpha !== undefined &&
          !(typeof value.alpha === 'number' && value.alpha >= 0 && value.alpha <= 1)
        ) {
          return 'a colour’s alpha is a number from 0 to 1'
        }
        if (
          value.hex !== undefined &&
          !(typeof value.hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.hex))
        ) {
          return 'a colour’s hex is six hexadecimal digits after `#`'
        }
        return null
      }
      case 'dimension':
        return isObject(value) &&
          typeof value.value === 'number' &&
          (value.unit === 'px' || value.unit === 'rem')
          ? null
          : 'a dimension is a number with the unit `px` or `rem`'
      case 'duration':
        return isObject(value) &&
          typeof value.value === 'number' &&
          (value.unit === 'ms' || value.unit === 's')
          ? null
          : 'a duration is a number with the unit `ms` or `s`'
      case 'number':
        return typeof value === 'number' && Number.isFinite(value)
          ? null
          : 'a number is a JSON number'
      case 'fontFamily':
        return typeof value === 'string' ||
          (Array.isArray(value) &&
            value.length > 0 &&
            value.every((each) => typeof each === 'string'))
          ? null
          : 'a font family is a name or a list of names'
      case 'fontWeight':
        return (typeof value === 'number' && value >= 1 && value <= 1000) ||
          (typeof value === 'string' && WEIGHT_WORDS.has(value))
          ? null
          : 'a font weight is a number from 1 to 1000, or one of the format’s words'
      case 'cubicBezier':
        return Array.isArray(value) &&
          value.length === 4 &&
          value.every((each) => typeof each === 'number') &&
          (value[0] as number) >= 0 &&
          (value[0] as number) <= 1 &&
          (value[2] as number) >= 0 &&
          (value[2] as number) <= 1
          ? null
          : 'a cubic Bézier is four numbers, the first and third from 0 to 1'
      default:
        return null
    }
  }

  for (const found of tokens.values()) {
    const type = typeOf(found.path, [])
    if (type === null || isAlias(found.value)) continue
    const where = found.path
    const value = found.value
    if (type === 'shadow') {
      const layers = Array.isArray(value) ? value : [value]
      layers.forEach((layer, index) => {
        if (!isObject(layer)) {
          faults.push(`${where}[${index}]: a shadow is an object`)
          return
        }
        subValue(`${where}[${index}].color`, 'color', layer.color)
        for (const field of ['offsetX', 'offsetY', 'blur', 'spread']) {
          subValue(`${where}[${index}].${field}`, 'dimension', layer[field])
        }
        if (layer.inset !== undefined && typeof layer.inset !== 'boolean') {
          faults.push(`${where}[${index}].inset: is true or false`)
        }
      })
    } else if (type === 'gradient') {
      if (!Array.isArray(value)) {
        faults.push(`${where}: a gradient is a list of stops`)
        continue
      }
      value.forEach((stop, index) => {
        if (!isObject(stop)) {
          faults.push(`${where}[${index}]: a stop is an object`)
          return
        }
        subValue(`${where}[${index}].color`, 'color', stop.color)
        if (!(typeof stop.position === 'number' || isAlias(stop.position))) {
          faults.push(`${where}[${index}].position: is a number`)
        }
      })
    } else if (type === 'typography') {
      if (!isObject(value)) {
        faults.push(`${where}: a typography is an object`)
        continue
      }
      subValue(`${where}.fontFamily`, 'fontFamily', value.fontFamily)
      subValue(`${where}.fontSize`, 'dimension', value.fontSize)
      subValue(`${where}.fontWeight`, 'fontWeight', value.fontWeight)
      subValue(`${where}.letterSpacing`, 'dimension', value.letterSpacing)
      subValue(`${where}.lineHeight`, 'number', value.lineHeight)
    } else {
      subValue(where, type, value)
    }
  }
  return faults
}
