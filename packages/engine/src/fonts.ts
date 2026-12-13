/**
 * The development check that the fonts the active system names are on the page.
 *
 * A system names its fonts, and the application loads them: a build imports each family's
 * Fontsource package, and a page with no build links each family's stylesheet. A family nothing
 * loaded draws in the fallback font, which looks close enough to pass unnoticed. This check
 * waits until the page and its fonts have loaded, then warns once per family that the page
 * cannot draw, naming the package and the stylesheet that load it.
 *
 * It reads the families from the theme's `--pm-font-*` properties on `<html>`, so it needs
 * nothing from the build. A family counts as drawn when `document.fonts.check` finds its faces
 * loaded and text set in it measures differently from the generic families. Both are needed:
 * `check` answers true for a family no stylesheet declares, and a family the operating system
 * has, such as Georgia, has no face to load.
 *
 * `process.env.NODE_ENV` is written as the bare member expression every application bundler
 * replaces, so a production build keeps none of this, as for `devWarning`.
 */

declare const process: { env: { NODE_ENV?: string } }

/** The theme's font roles, as the custom properties a system's sheet sets on `<html>`. */
const ROLES = ['body', 'heading', 'display', 'mono'] as const

/** The family names that are CSS keywords or the operating system's own, which nothing loads. */
const GENERIC = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'math',
  'emoji',
  'fangsong',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
  'ui-rounded',
  '-apple-system',
  'blinkmacsystemfont',
])

/** Each family checked on this page, so a family is checked and reported once. */
const checked = new Set<string>()

/**
 * The npm package that holds a family, as the theme names it (`fontPackage` in
 * `@polymorph/theme`, which `fonts.test.ts` holds this to): `Geist Variable` is
 * `@fontsource-variable/geist`, and `Baloo 2` is `@fontsource/baloo-2`. A copy, because the
 * theme's module loads its schema library, which the runtime does not ship.
 */
export function fontPackageOf(family: string): string {
  const variable = /\s+Variable$/.test(family)
  const slug = family
    .replace(/\s+Variable$/, '')
    .toLowerCase()
    .replace(/\s+/g, '-')
  return `${variable ? '@fontsource-variable' : '@fontsource'}/${slug}`
}

/** The first family of a font stack, unquoted, or `null` when it is a generic family. */
export function leadingFamily(stack: string): string | null {
  const first =
    stack
      .split(',')[0]
      ?.trim()
      .replace(/^(["'])(.*)\1$/, '$2') ?? ''
  return first === '' || GENERIC.has(first.toLowerCase()) ? null : first
}

/** Whether text set in `family` measures differently from each generic family alone. */
function drawn(family: string): boolean {
  const context = document.createElement('canvas').getContext('2d')
  if (context === null) return true
  const width = (font: string) => {
    context.font = font
    return context.measureText('mmmmmmmmmmlli WQ@#').width
  }
  return ['monospace', 'serif', 'sans-serif'].some(
    (generic) => width(`72px "${family}", ${generic}`) !== width(`72px ${generic}`),
  )
}

/** Resolves when the window has loaded every stylesheet the page links, and their fonts. */
async function settled(): Promise<void> {
  if (document.readyState !== 'complete') {
    await new Promise<void>((done) => window.addEventListener('load', () => done(), { once: true }))
  }
  await document.fonts.ready
}

/**
 * Checks the families the active system names, once each, and warns for each one the page
 * cannot draw. Resolves to the families it warned about. It does nothing in a production build
 * or where there is no document.
 */
export async function checkFonts(): Promise<string[]> {
  if (process.env.NODE_ENV === 'production') return []
  if (typeof document === 'undefined' || !('fonts' in document)) return []
  await settled()
  const root = document.documentElement
  const style = getComputedStyle(root)
  const system = root.getAttribute('data-system') ?? 'the system'
  // Marked before the next wait, so a check that starts meanwhile leaves these families alone.
  const families: string[] = []
  for (const role of ROLES) {
    const family = leadingFamily(style.getPropertyValue(`--pm-font-${role}`))
    if (family === null || checked.has(family)) continue
    checked.add(family)
    families.push(family)
  }
  const missing: string[] = []
  for (const family of families) {
    const spec = `16px "${family}"`
    await document.fonts.load(spec).catch(() => [])
    if (document.fonts.check(spec) && drawn(family)) continue
    missing.push(family)
    const pkg = fontPackageOf(family)
    console.warn(
      `polymorph: ${system} names the font "${family}", which this page has not loaded, so ` +
        'its text draws in a fallback font. In an app with a build, install and import ' +
        `${pkg}. On a page with no build, link its stylesheet: ` +
        `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/${pkg}@<version>/index.css">`,
    )
  }
  return missing
}

/**
 * Checks the active system's fonts once the page has loaded, and again when `<html>` is given
 * another system or palette. Returns the function that stops watching. It does nothing in a
 * production build.
 */
export function watchFonts(): () => void {
  if (process.env.NODE_ENV !== 'production') return watching()
  return () => undefined
}

function watching(): () => void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
    return () => undefined
  }
  void checkFonts()
  const observer = new MutationObserver(() => void checkFonts())
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-system', 'data-palette'],
  })
  return () => observer.disconnect()
}
