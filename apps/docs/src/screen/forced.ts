/**
 * Forced colours, as far as a page can show them.
 *
 * In forced colours (Windows' contrast themes, for one) the browser draws a page in a few system
 * colours the person chose: text, backgrounds, links, buttons, disabled text and the highlight. It
 * drops every shadow and every background gradient, and colours each border as text. A page cannot
 * turn this on, so the frame does what it can: every colour token of the theme sheet it wears takes
 * the system colour its role is given, every shadow is removed, and the system's own rules for
 * forced colours apply (`media.ts`). The keywords (`Canvas`, `CanvasText`, `LinkText`) are the
 * browser's, in light or dark as the screen is shown.
 *
 * A colour the screen draws that is not a token, such as a picture, a brand's mark or a colour a
 * person picked, keeps its colours, as a member that opts out of forced colours does.
 */

/** A value that is a colour. */
const COLOUR_VALUE =
  /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(|\btransparent\b/i

/** A value that is a picture: a gradient or a file. */
const IMAGE_VALUE = /\b(?:url|image-set|(?:repeating-)?(?:linear|radial|conic)-gradient)\(/i

/** A shadow or a glow, which forced colours remove. */
const SHADOW_NAME = /^--pm-(?:shadow|glow)-/

/** Each custom property a sheet declares, with every value it is given there. */
function declarations(css: string): Map<string, string[]> {
  const found = new Map<string, string[]>()
  for (const [, name, value] of css.matchAll(/(--pm-[a-z0-9-]+)\s*:\s*([^;{}]*)/g)) {
    if (name === undefined || value === undefined) continue
    const values = found.get(name) ?? []
    values.push(value.trim())
    found.set(name, values)
  }
  return found
}

/** The system colour a colour token takes in forced colours, by the role its name gives it. */
export function forcedColour(name: string): string {
  if (SHADOW_NAME.test(name)) return 'none'
  // A scrim keeps its see-through, as the browser keeps a background's alpha.
  if (name.includes('scrim')) return 'color-mix(in srgb, Canvas 50%, transparent)'
  if (name.endsWith('-glow')) return 'transparent'
  if (name.includes('focus')) return 'Highlight'
  if (name.includes('disabled')) return 'GrayText'
  if (/^--pm-accent-(?:text|underline)$/.test(name)) return 'LinkText'
  if (name.endsWith('-contrast')) return 'ButtonText'
  if (name.startsWith('--pm-text-') || name.endsWith('-text')) return 'CanvasText'
  if (name.startsWith('--pm-border-') || name.endsWith('-border')) return 'CanvasText'
  if (name.startsWith('--pm-chart-')) return 'CanvasText'
  if (/^--pm-accent-(?:bg|gradient)/.test(name) || name.includes('-solid')) return 'ButtonFace'
  return 'Canvas'
}

/**
 * The colour tokens a theme sheet declares, each with the system colour it takes: a token whose
 * value is a colour, a picture or a shadow, or names another such token. Sizes, fonts, durations
 * and the axis flags are left as they are.
 */
export function forcedTokens(themeCSS: string): Map<string, string> {
  const declared = declarations(themeCSS)
  const coloured = new Set<string>()
  for (const [name, values] of declared) {
    if (
      SHADOW_NAME.test(name) ||
      values.some((value) => COLOUR_VALUE.test(value) || IMAGE_VALUE.test(value))
    ) {
      coloured.add(name)
    }
  }
  // A token that names a colour token is a colour token too, at any depth.
  for (let grew = true; grew;) {
    grew = false
    for (const [name, values] of declared) {
      if (coloured.has(name)) continue
      const named = values.some((value) =>
        [...value.matchAll(/var\(\s*(--pm-[a-z0-9-]+)/g)].some(([, other]) =>
          coloured.has(other ?? ''),
        ),
      )
      if (named) {
        coloured.add(name)
        grew = true
      }
    }
  }
  return new Map([...coloured].sort().map((name) => [name, forcedColour(name)]))
}

/** The attribute on the page's root that puts forced colours on. */
export const FORCED_ATTRIBUTE = 'data-pm-colors'

/**
 * The sheet that draws a page in forced colours while its root says so. Each rule is wrapped in
 * `:where()`, so it weighs nothing against a rule of the system's own for forced colours, which
 * the browser lets choose system colours of its own. Each value is important, so it holds against
 * a theme scope set on any element of the screen.
 */
export function forcedSheet(themeCSS: string, scheme: 'light' | 'dark'): string {
  const on = `html[${FORCED_ATTRIBUTE}="forced"]`
  const tokens = [...forcedTokens(themeCSS)]
    .map(([name, value]) => `${name}: ${value} !important;`)
    .join(' ')
  return [
    `:where(${on}), :where(${on} *) { ${tokens} }`,
    `:where(${on}) { color-scheme: ${scheme} !important; background-color: Canvas !important; color: CanvasText !important; }`,
    `:where(${on} *) { color-scheme: inherit !important; }`,
    `:where(${on} *), :where(${on} *)::before, :where(${on} *)::after { box-shadow: none !important; text-shadow: none !important; }`,
  ].join('\n')
}
