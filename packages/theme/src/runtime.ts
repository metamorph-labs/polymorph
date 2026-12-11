import type { Density, MotionTemperament } from './axes'
import { cssVarName, DATA_ATTRS, MORE_CONTRAST_QUERY } from './css-vars'
import { sha256Base64 } from './sha256'

export { cssVarName, DATA_ATTRS, MORE_CONTRAST_QUERY }
import type { Mode, ModePreference } from './theme'

/**
 * The only module in `@polymorph/theme` that touches the DOM (asserted by
 * `runtime.test.ts`). It sets attributes on `<html>` and puts `<style>` in
 * `<head>`, so switching a pairing is a CSS scope change, not a React render.
 */

/**
 * The keys a reader's choices are stored under. A page hydrated with a
 * `storage` name stores each under that name and a colon (`cairn:pm-system`).
 */
export const STORAGE_KEYS = {
  system: 'pm-system',
  palette: 'pm-palette',
  mode: 'pm-mode',
  density: 'pm-density',
  motion: 'pm-motion',
} as const

/**
 * The legacy single-name key from the one-name format. Not in `STORAGE_KEYS`
 * because nothing writes it. Hydration reads it once, migrates the choice and
 * removes it.
 */
const LEGACY_THEME_KEY = 'pm-theme'

/**
 * What comes before each of `STORAGE_KEYS` in this document: the empty string,
 * or the `storage` name the last hydration was given and a colon. Hydration
 * sets it and every setter reads it, so a setter stores under the name the
 * page hydrated with. The setters take no name of their own for that reason.
 */
let prefix = ''

const prefixOf = (storage: string | undefined): string => (storage ? `${storage}:` : '')

/** The key this document stores one choice under. */
const keyOf = (choice: keyof typeof STORAGE_KEYS): string => prefix + STORAGE_KEYS[choice]

const DARK_QUERY = '(prefers-color-scheme: dark)'

function root(): HTMLElement | undefined {
  return typeof document === 'undefined' ? undefined : document.documentElement
}

function read(key: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key)
  } catch {
    // Private-mode Safari throws on access. A theme preference is not worth an
    // exception.
    return null
  }
}

function write(key: string, value: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* see `read` */
  }
}

function apply(attr: string, value: string | null): void {
  const element = root()
  if (!element) return
  if (value === null) element.removeAttribute(attr)
  else element.setAttribute(attr, value)
}

const STYLE_ID = 'pm-themes'
const PAIRING_ATTR = 'data-pm-pairing'

/** How `installThemeCSS` and `appendThemeCSS` write their `<style>`. */
export interface ThemeStyleOptions {
  /**
   * The nonce a Content Security Policy's `style-src` allows, which the
   * `<style>` carries so a policy without `'unsafe-inline'` applies it. When
   * none is given, the nonce of `<meta property="csp-nonce">` is used, the
   * element Vite writes when its `html.cspNonce` is set
   * (`docs/content-security-policy.md`). With neither, the `<style>` has no
   * nonce.
   */
  readonly nonce?: string
}

/**
 * The nonce a `<style>` the runtime writes carries: the one given, else the
 * page's `<meta property="csp-nonce">`. A browser empties a nonce attribute
 * on a page whose policy came in a header and keeps the value in the element's
 * `nonce` property, so the property is read first, as Vite's own client reads
 * it.
 */
function styleNonce(options: ThemeStyleOptions): string | undefined {
  if (options.nonce !== undefined) return options.nonce
  const meta = document.querySelector('meta[property="csp-nonce"]')
  if (!(meta instanceof HTMLMetaElement)) return undefined
  return meta.nonce || meta.getAttribute('nonce') || undefined
}

/**
 * A `<style>` for a sheet. The nonce is written as the attribute, which sets
 * the value a policy checks in every engine, as Vite's client writes it.
 */
function themeStyle(options: ThemeStyleOptions): HTMLStyleElement {
  const style = document.createElement('style')
  const nonce = styleNonce(options)
  if (nonce !== undefined) style.setAttribute('nonce', nonce)
  return style
}

/**
 * Puts the emitted sheet in `<head>` as one `<style>`, replacing any previous
 * one. An app never imports a library stylesheet, which lets `no-app-css` have
 * no exceptions.
 *
 * This is the **eager** sheet: every system with its default palette, at
 * module load. `appendThemeCSS` adds cross-pairings.
 *
 * A page whose policy allows no inline style gives the `<style>` a nonce
 * (`options.nonce`, or the page's `<meta property="csp-nonce">`). A sheet
 * already on the page keeps the nonce it was written with.
 */
export function installThemeCSS(css: string, options: ThemeStyleOptions = {}): void {
  if (typeof document === 'undefined') return
  const existing = document.getElementById(STYLE_ID)
  const style = existing instanceof HTMLStyleElement ? existing : themeStyle(options)
  style.id = STYLE_ID
  style.textContent = css
  if (!existing) document.head.prepend(style)
}

function pairingStyle(pairId: string): HTMLStyleElement | null {
  const found = document.querySelector(`style[${PAIRING_ATTR}="${pairId}"]`)
  return found instanceof HTMLStyleElement ? found : null
}

/** Whether this pairing's block is already on the page. */
export function hasPairingCSS(pairId: string): boolean {
  if (typeof document === 'undefined') return false
  return pairingStyle(pairId) !== null
}

/**
 * Appends one pairing's block, once per pair id (lazy pairing).
 *
 * Emitting every system × palette block eagerly would multiply the sheet by the
 * palette count. So a cross-pairing is installed when first chosen: the app's
 * `ensurePairing(system, palette)` derives the block and passes it here. **The
 * caller resolves and emits.** This module has no catalogue; it manages the DOM
 * and installs each block once.
 *
 * To skip the derivation too, call `hasPairingCSS` first. An already installed
 * id is a no-op either way. The `<style>` takes a nonce as `installThemeCSS`'s
 * does.
 *
 * The block goes directly after the eager sheet, not at the end of `<head>`.
 * Every block is in the cascade layer `polymorph-base`, so application CSS
 * outweighs it wherever it goes. The eager sheet is prepended so it names that
 * layer before any layer an application's stylesheet names, and a pairing kept
 * beside it stays in the order the blocks were written for.
 */
export function appendThemeCSS(css: string, pairId: string, options: ThemeStyleOptions = {}): void {
  if (typeof document === 'undefined') return
  if (pairingStyle(pairId) !== null) return

  const style = themeStyle(options)
  style.setAttribute(PAIRING_ATTR, pairId)
  style.textContent = css

  const base = document.getElementById(STYLE_ID)
  if (base?.parentNode) base.parentNode.insertBefore(style, base.nextSibling)
  else document.head.prepend(style)
}

/**
 * Applies a system. The pairing's CSS must already be installed: an app with
 * cross-pairings calls `ensurePairing` first, or no block matches.
 *
 * A reader who has not chosen a mode wears the system's default, so while
 * this document wears a default the mode moves to the new system's.
 */
export function setSystem(name: string): void {
  apply(DATA_ATTRS.system, name)
  write(keyOf('system'), name)
  if (defaulted && defaultModeOf(name) !== applied) applyDefault(name)
}

export function setPalette(name: string): void {
  apply(DATA_ATTRS.palette, name)
  write(keyOf('palette'), name)
}

export function getSystem(): string | null {
  return root()?.getAttribute(DATA_ATTRS.system) ?? null
}

export function getPalette(): string | null {
  return root()?.getAttribute(DATA_ATTRS.palette) ?? null
}

let stopWatchingSystem: (() => void) | undefined

/**
 * The preference this document wears: the one the last `setMode` applied, or
 * the system's default that hydration or `setSystem` applied, and `null`
 * before either. It is held here as well as stored, because storage can
 * refuse the write and another tab can overwrite it, and neither changes what
 * this document wears.
 */
let applied: ModePreference | null = null

/**
 * Whether `applied` is a system's default rather than a reader's choice. A
 * default is never stored, so a later change of the default, or a switch of
 * system, still reaches a reader who never chose.
 */
let defaulted = false

/** Each installed system's `defaultMode`, as `hydrateTheme` or `hydrateMode` received it. */
let defaultModes: Readonly<Record<string, ModePreference>> = {}

/**
 * A system's default mode as the catalogue gives it, and `system` for a system
 * it does not name or before any hydration.
 */
function defaultModeOf(system: string | null): ModePreference {
  if (system === null || !Object.prototype.hasOwnProperty.call(defaultModes, system)) {
    return 'system'
  }
  const mode = defaultModes[system]
  return mode === 'light' || mode === 'dark' ? mode : 'system'
}

/** The stored preference, or `null` where nothing valid is stored. */
function storedMode(): ModePreference | null {
  const stored = read(keyOf('mode'))
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : null
}

const modeListeners = new Set<() => void>()

/** Tells each `watchMode` listener that the preference or the applied mode may have changed. */
function announceMode(): void {
  for (const listener of [...modeListeners]) listener()
}

function prefersDark(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia(DARK_QUERY).matches
}

/**
 * `system` is a preference, not a mode: stored as `system`, applied as the OS's
 * current mode, and reapplied when that changes. (Here "system" is the OS
 * setting, not a design system.) Each call, and each change of the OS's mode
 * while `system` is applied, calls the `watchMode` listeners.
 *
 * It is the reader's choice, so it is stored, and it wins over every system's
 * default from then on.
 */
export function setMode(preference: ModePreference): void {
  defaulted = false
  write(keyOf('mode'), preference)
  applyMode(preference)
}

/** Applies a system's default mode without storing it. */
function applyDefault(system: string | null): void {
  applyMode(defaultModeOf(system))
  defaulted = true
}

/** Applies a preference to the document, without storing it. */
function applyMode(preference: ModePreference): void {
  applied = preference
  stopWatchingSystem?.()
  stopWatchingSystem = undefined

  if (preference !== 'system') {
    apply(DATA_ATTRS.mode, preference)
    announceMode()
    return
  }

  if (typeof matchMedia === 'undefined') {
    apply(DATA_ATTRS.mode, 'light')
    announceMode()
    return
  }

  const query = matchMedia(DARK_QUERY)
  const sync = () => apply(DATA_ATTRS.mode, query.matches ? 'dark' : 'light')
  const follow = () => {
    sync()
    announceMode()
  }
  sync()
  query.addEventListener('change', follow)
  stopWatchingSystem = () => query.removeEventListener('change', follow)
  announceMode()
}

/**
 * The preference this document wears, which may be `system`: the one the last
 * `setMode` applied, the system's default that hydration applied, or before
 * either the stored one. With nothing stored it is the worn system's
 * `defaultMode` where the modes hydration received name it, and `system`
 * where they do not. The pre-paint script applies the same, so the two agree
 * until a `setMode`.
 */
export function getModePreference(): ModePreference {
  if (applied !== null) return applied
  return storedMode() ?? defaultModeOf(getSystem())
}

/** The mode currently applied. Unlike the preference, it is never `system`. */
export function getMode(): Mode {
  return root()?.getAttribute(DATA_ATTRS.mode) === 'dark' ? 'dark' : 'light'
}

/** The document's mode preference and the mode it resolves to, read together. */
export interface ModeReading {
  /** `light`, `dark` or `system`, as `getModePreference` gives it. */
  readonly preference: ModePreference
  /** The mode applied, `light` or `dark`, as `getMode` gives it. */
  readonly mode: Mode
}

/**
 * The reading where there is no document: nothing is stored, so the
 * preference is `system`, and no mode is applied, so the mode is `light`. A
 * server render reads it, and a foundation returns it while its framework
 * hydrates the server's markup, so the first render in the browser is the
 * server's.
 */
export const SERVER_MODE: ModeReading = { preference: 'system', mode: 'light' }

let lastReading: ModeReading = SERVER_MODE

/**
 * The preference and the applied mode now. The same object is returned until
 * one of the two changes, so a framework's store can compare readings by
 * identity.
 */
export function readMode(): ModeReading {
  const preference = getModePreference()
  const mode = getMode()
  if (lastReading.preference !== preference || lastReading.mode !== mode) {
    lastReading = { preference, mode }
  }
  return lastReading
}

/**
 * Calls `listener` after each `setMode`, and each time the OS's mode changes
 * while `system` is applied, until the function it returns is called. The
 * listener takes a new `readMode`. It hears what this runtime applies: an
 * attribute another script writes on `<html>`, and a choice another tab
 * stores, are not changes to this document's preference.
 */
export function watchMode(listener: () => void): () => void {
  if (typeof document === 'undefined') return () => {}
  modeListeners.add(listener)
  return () => {
    modeListeners.delete(listener)
  }
}

/**
 * Overrides the theme axis's density. `null` restores the default. Density
 * inside the page is a `<DensityScope>` (`@polymorph/react-ui`).
 */
export function setDensityDefault(density: Density | null): void {
  apply(DATA_ATTRS.density, density)
  write(keyOf('density'), density)
}

export function setMotionTemperament(temperament: MotionTemperament | null): void {
  apply(DATA_ATTRS.motion, temperament)
  write(keyOf('motion'), temperament)
}

/**
 * What is installed on the page, the only thing that can validate a stored
 * name. `systems` maps each system to its default palette, which the fallback,
 * the migration and the stale-palette rule all need.
 */
export interface InstalledCatalogue {
  systems: Readonly<Record<string, string>>
  palettes: readonly string[]
  /**
   * Each system's `defaultMode`: the mode preference of a reader who has not
   * chosen one. A system it does not name, and every system when it is
   * absent, follows the device (`system`).
   */
  modes?: Readonly<Record<string, ModePreference>>
}

function defaultPaletteOf(system: string | null, installed?: InstalledCatalogue): string | null {
  if (system === null || installed === undefined) return null
  return installed.systems[system] ?? null
}

/**
 * The legacy key `pm-theme` holds one name, an old preset. It becomes the
 * system, with that system's default palette, written once, and the legacy
 * key is removed so this runs only once.
 *
 * Only the catalogue knows a system's palette. Without it nothing is migrated
 * **and the legacy key is kept** for a later hydration.
 *
 * It runs only for the unscoped keys. The legacy key has no name, so a page
 * hydrated with a `storage` name cannot tell whether it was that page's.
 */
function migrateLegacyTheme(installed?: InstalledCatalogue): void {
  if (installed === undefined || prefix !== '') return
  if (read(STORAGE_KEYS.system) !== null) return

  const legacy = read(LEGACY_THEME_KEY)
  if (legacy === null) return

  const palette = installed.systems[legacy]
  if (palette !== undefined) {
    write(STORAGE_KEYS.system, legacy)
    write(STORAGE_KEYS.palette, palette)
  }
  // An unknown legacy name is stale, not migrated. The rules below apply the
  // fallback and write nothing back.
  write(LEGACY_THEME_KEY, null)
}

/**
 * Re-applies the stored preferences and re-attaches the `prefers-color-scheme`
 * listener, which the pre-paint script cannot. Call once on mount; repeat
 * calls are safe.
 *
 * **Staleness, for both keys.** A stored name not in `installed` was renamed or
 * removed, and the document points at CSS that does not exist. The pre-paint
 * script has no installed set to check against and no room in its 500-byte
 * budget for one, so hydration is the first point to validate.
 * Without `installed`, nothing is checked or migrated and no default palette
 * can be supplied.
 *
 *  - a stale **system** falls back to `fallbackSystem` with its default
 *    palette, and the stored palette is cleared too, because it was chosen for
 *    the missing system;
 *  - a stale **palette** falls back to the current system's default.
 *
 * The stale key is cleared, or the next pre-paint would reapply it. Fallbacks
 * are never written back: only `setSystem` or `setPalette` stores a
 * preference, so later default changes still reach this user.
 *
 * **The mode** is `hydrateMode`'s step, with `installed.modes`. A stored
 * preference is applied. With none stored, the worn system's default is
 * applied and not stored, for the same reason: only `setMode` stores a mode, so
 * a reader who never chose one follows the system's default, and the next
 * system's after a `setSystem`.
 *
 * **`options.storage`** names the stored choice, for two applications served
 * from one origin. With `{ storage: 'cairn' }`, hydration reads `cairn:pm-system`
 * and the other keys under that name, and every setter writes under it until
 * the next hydration. Without it the keys are `STORAGE_KEYS`. The pre-paint
 * script is built with the same name (`prepaintScript`).
 */
export function hydrateTheme(
  fallbackSystem?: string,
  installed?: InstalledCatalogue,
  options: { readonly storage?: string } = {},
): void {
  prefix = prefixOf(options.storage)
  migrateLegacyTheme(installed)

  const storedSystem = read(keyOf('system'))
  const storedPalette = read(keyOf('palette'))

  const systemStale =
    storedSystem !== null && installed !== undefined && !(storedSystem in installed.systems)
  const paletteStale =
    storedPalette !== null && installed !== undefined && !installed.palettes.includes(storedPalette)

  // A stale system also clears its palette, chosen for a pairing that no longer
  // exists. A palette key left alone would make the next load differ from this.
  if (systemStale) {
    write(keyOf('system'), null)
    write(keyOf('palette'), null)
  } else if (paletteStale) {
    write(keyOf('palette'), null)
  }

  const system = (systemStale ? null : storedSystem) ?? fallbackSystem ?? null
  const keptPalette = systemStale || paletteStale ? null : storedPalette
  const palette = keptPalette ?? defaultPaletteOf(system, installed)

  // A stale name with no replacement removes the attribute. Other paths only
  // apply what they have.
  if (system !== null || systemStale) apply(DATA_ATTRS.system, system)
  if (palette !== null || systemStale || paletteStale) apply(DATA_ATTRS.palette, palette)

  const density = read(keyOf('density'))
  if (density) apply(DATA_ATTRS.density, density)

  const motion = read(keyOf('motion'))
  if (motion) apply(DATA_ATTRS.motion, motion)

  hydrateMode(installed?.modes, options)
}

/**
 * The mode step of `hydrateTheme`, and nothing else, for a page that names
 * its pairing in its markup and installs no catalogue the runtime can know,
 * such as a page with no build. It applies a choice this document made, else
 * the stored one, else the worn system's default from `modes`, which it does
 * not store, and re-attaches the `prefers-color-scheme` listener when the
 * preference is `system`. So `getModePreference`, `readMode` and a ModeSwitch
 * read the preference the pre-paint script applied.
 *
 * `modes` maps each system to its `defaultMode`, as `InstalledCatalogue.modes`
 * does, and a system it does not name follows the device. It reads no stored
 * system or palette and judges none stale, because it has no catalogue to
 * judge them by: the pairing stays as the pre-paint script and the markup left
 * it. A repeat call is safe, and the last call's `modes` is the one `setSystem`
 * reads.
 *
 * `options.storage` names the stored choice, as it does for `hydrateTheme`.
 */
export function hydrateMode(
  modes: Readonly<Record<string, ModePreference>> = {},
  options: { readonly storage?: string } = {},
): void {
  prefix = prefixOf(options.storage)
  defaultModes = modes
  // A choice this document made, then a stored one, then the default.
  const chosen = applied !== null && !defaulted ? applied : storedMode()
  if (chosen !== null) setMode(chosen)
  else applyDefault(getSystem())
}

/**
 * For tests: releases the `prefers-color-scheme` subscription and forgets the
 * applied preference, the catalogue's default modes and the `storage` name, so
 * the next read is the stored one under the unscoped keys.
 */
export function teardownTheme(): void {
  stopWatchingSystem?.()
  stopWatchingSystem = undefined
  applied = null
  defaulted = false
  defaultModes = {}
  prefix = ''
}

/**
 * The pre-paint script, with `unstored` as the expression for the preference
 * of a reader who stored none, after the declarations in `declare`, reading
 * each key with `scope` before it.
 *
 * Each read of storage has its own `try` (`g`). A browser that blocks storage
 * throws on the read, and some sandboxed frames have no `localStorage`; both
 * read as nothing stored, so the device's scheme and the system's default
 * still apply, as `hydrateMode` applies them. `a` sets an attribute only for a
 * value that is there. The outer `try` keeps the script from throwing where
 * `matchMedia` is missing.
 */
const prepaint = (unstored: string, declare = '', scope = ''): string =>
  `(function(){try{var d=document.documentElement,a=function(k,v){v&&d.setAttribute(k,v)},` +
  `g=function(k){try{return localStorage.getItem(k)}catch(e){}},` +
  `t=g('${scope}${STORAGE_KEYS.system}'),p=g('${scope}${STORAGE_KEYS.palette}'),` +
  declare +
  `m=g('${scope}${STORAGE_KEYS.mode}')||${unstored},` +
  `y=g('${scope}${STORAGE_KEYS.density}'),o=g('${scope}${STORAGE_KEYS.motion}');` +
  `a('${DATA_ATTRS.system}',t);a('${DATA_ATTRS.palette}',p);` +
  `a('${DATA_ATTRS.mode}',m==='system'?(matchMedia('${DARK_QUERY}').matches?'dark':'light'):m);` +
  `a('${DATA_ATTRS.density}',y);a('${DATA_ATTRS.motion}',o)}catch(e){}})()`

/**
 * Inline this in `<head>`, before any stylesheet, to apply the stored pairing
 * and mode before first paint. Built from the constants above, so keys and
 * attributes match.
 *
 * Under 500 bytes (asserted in tests), a one-liner that never throws, because
 * it blocks parsing. It applies `pm-system`/`pm-palette` if present and **does
 * no migration**: a legacy visitor sees the fallback until hydration migrates
 * them, which keeps the script simple.
 *
 * It knows no system, so a reader who stored no mode follows the device. A
 * page whose systems open in `light` or `dark` inlines `prepaintScript` instead.
 *
 * The call that builds it is marked pure, so a bundler drops the script from
 * an application that does not inline it. Unmarked, a call is kept, and every
 * application that imports the runtime would carry the script's text.
 */
export const PREPAINT_SCRIPT = /* @__PURE__ */ prepaint(`'system'`)

/** What `prepaintScript` builds the pre-paint script for. */
export interface PrepaintOptions {
  /**
   * Each system's `defaultMode`, as `InstalledCatalogue.modes` holds it. The
   * script carries the systems whose default is `light` or `dark`, and every
   * other system follows the device.
   */
  readonly modes?: Readonly<Record<string, ModePreference>>
  /**
   * The system a page wears when nothing is stored and `<html>` names none in
   * its markup: the fallback `hydrateTheme` is given.
   */
  readonly system?: string
  /**
   * The name the page's stored choice is kept under, the `storage` that
   * `hydrateTheme` or `hydrateMode` is given. With `cairn` the script reads
   * `cairn:pm-system` and the other keys under that name. It is a slug of
   * lowercase letters, digits and hyphens, because it is written into the
   * script, and any other name throws.
   */
  readonly storage?: string
}

/**
 * The pre-paint script for a page that knows its systems' default modes. With
 * nothing stored it applies the mode hydration applies: the worn system's
 * default, where the worn system is the stored one, else `<html data-system>`
 * as the page's markup writes it, else `system`. So a page whose system opens
 * dark is dark from the first paint.
 *
 * It is `PREPAINT_SCRIPT` when no system's default is `light` or `dark` and no
 * `storage` is named. Each such system adds its name and mode to the script,
 * which blocks parsing, so `runtime.test.ts` holds the script built for the
 * house catalogue to a budget of its own. A `storage` name adds itself and a
 * colon before each of the five keys.
 */
export function prepaintScript(options: PrepaintOptions = {}): string {
  const { storage } = options
  if (storage !== undefined && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(storage)) {
    throw new Error(
      `polymorph: storage ${JSON.stringify(storage)} is not a slug of lowercase letters, digits and hyphens`,
    )
  }
  const scope = prefixOf(storage)
  const fixed = Object.entries(options.modes ?? {})
    .filter(([, mode]) => mode === 'light' || mode === 'dark')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  if (fixed.length === 0) return scope === '' ? PREPAINT_SCRIPT : prepaint(`'system'`, '', scope)
  // JSON is a JavaScript literal. `<` is escaped so a name cannot close the inline script.
  const literal = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')
  const worn =
    `t||d.getAttribute('${DATA_ATTRS.system}')` +
    (options.system === undefined ? '' : `||${literal(options.system)}`)
  return prepaint(
    `M.hasOwnProperty(n)&&M[n]||'system'`,
    `n=${worn},M=${literal(Object.fromEntries(fixed))},`,
    scope,
  )
}

/**
 * The hash source a Content Security Policy's `script-src` allows the
 * pre-paint script by: `'sha256-…'`, quotes included, for the script
 * `prepaintScript` builds from the same options. A page that inlines the
 * script and allows no inline script lists it, and a page whose options change
 * lists the new hash, because one byte more is another script
 * (`docs/content-security-policy.md`).
 *
 * The digest is computed here with no dependency, so it is the same on a
 * server, in a build and in a page.
 */
export function prepaintScriptHash(options: PrepaintOptions = {}): string {
  return `'sha256-${sha256Base64(prepaintScript(options))}'`
}

/** True when the OS prefers dark. For toolbars showing "system (dark)". */
export function systemPrefersDark(): boolean {
  return prefersDark()
}
