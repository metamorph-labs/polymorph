/**
 * @vitest-environment jsdom
 *
 * One of the few `logic` files that requests a DOM. The runtime writes data
 * attributes on `documentElement`, uses `localStorage`, and appends to `head`,
 * so its `typeof document === 'undefined'` guards only matter with a document.
 * In `node` this file would pass silently through all six guards and test
 * nothing, which is worse than failing.
 */

import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  appendThemeCSS,
  getMode,
  getModePreference,
  getPalette,
  getSystem,
  hasPairingCSS,
  hydrateMode,
  hydrateTheme,
  installThemeCSS,
  PREPAINT_SCRIPT,
  prepaintScript,
  prepaintScriptHash,
  readMode,
  SERVER_MODE,
  setDensityDefault,
  setMode,
  setMotionTemperament,
  setPalette,
  setSystem,
  STORAGE_KEYS,
  teardownTheme,
  watchMode,
  type InstalledCatalogue,
} from './runtime'

const html = () => document.documentElement

/** The legacy single key, written out instead of imported because nothing writes it. */
const LEGACY_KEY = 'pm-theme'

const ATTRS = ['data-system', 'data-palette', 'data-mode', 'data-density', 'data-motion']

/** What the page has CSS for, which hydration validates stored names against. */
const INSTALLED: InstalledCatalogue = {
  systems: { pastel: 'amethyst', terminal: 'petrol' },
  palettes: ['amethyst', 'petrol', 'orchid'],
}

/** The same catalogue with each system's default mode: pastel follows the device, terminal is dark. */
const WITH_MODES: InstalledCatalogue = {
  ...INSTALLED,
  modes: { pastel: 'system', terminal: 'dark' },
}

/**
 * Storage a reader's browser refuses, each as a function that installs it for one test. A
 * browser that blocks storage throws when the page names `localStorage` (Chrome) or when it
 * reads from it, and a sandboxed frame can have none.
 */
const BLOCKED: Record<string, () => void> = {
  'throws when named': () => {
    // Stubbed first, so `vi.unstubAllGlobals` puts back the document's own storage.
    vi.stubGlobal('localStorage', undefined)
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('The operation is insecure.', 'SecurityError')
      },
    })
  },
  'throws on a read': () =>
    vi.stubGlobal('localStorage', {
      getItem() {
        throw new DOMException('The operation is insecure.', 'SecurityError')
      },
      setItem() {
        throw new DOMException('The operation is insecure.', 'SecurityError')
      },
      removeItem() {
        throw new DOMException('The operation is insecure.', 'SecurityError')
      },
    }),
  'is not there': () => vi.stubGlobal('localStorage', undefined),
}

beforeEach(() => {
  // The logic project shares modules between files, so a preference another file applied is
  // forgotten here as well as after each test.
  teardownTheme()
  localStorage.clear()
  for (const attr of ATTRS) html().removeAttribute(attr)
  document.head.replaceChildren()
})

afterEach(() => {
  teardownTheme()
  vi.unstubAllGlobals()
})

describe('setSystem / setPalette', () => {
  it('sets each attribute and persists each choice', () => {
    setSystem('terminal')
    setPalette('orchid')

    expect(html().getAttribute('data-system')).toBe('terminal')
    expect(html().getAttribute('data-palette')).toBe('orchid')
    expect(localStorage.getItem(STORAGE_KEYS.system)).toBe('terminal')
    expect(localStorage.getItem(STORAGE_KEYS.palette)).toBe('orchid')
    expect(getSystem()).toBe('terminal')
    expect(getPalette()).toBe('orchid')
  })

  it('changes one half without changing the other, so a cross-pairing is two calls', () => {
    setSystem('pastel')
    setPalette('petrol')
    setSystem('terminal')

    expect(html().getAttribute('data-palette')).toBe('petrol')
    expect(localStorage.getItem(STORAGE_KEYS.palette)).toBe('petrol')
  })
})

describe('setMode', () => {
  it('applies an explicit mode directly', () => {
    setMode('dark')
    expect(html().getAttribute('data-mode')).toBe('dark')
    expect(getMode()).toBe('dark')
    expect(getModePreference()).toBe('dark')
  })

  it('stores `system` as a preference but paints a concrete mode', () => {
    stubMatchMedia(true)
    setMode('system')
    expect(getModePreference()).toBe('system')
    expect(html().getAttribute('data-mode')).toBe('dark')
  })

  it('follows the OS when the preference is system', () => {
    const media = stubMatchMedia(false)
    setMode('system')
    expect(html().getAttribute('data-mode')).toBe('light')

    media.matches = true
    media.emit()
    expect(html().getAttribute('data-mode')).toBe('dark')
  })

  it('stops following the OS once an explicit mode is chosen', () => {
    const media = stubMatchMedia(false)
    setMode('system')
    setMode('light')

    media.matches = true
    media.emit()
    expect(html().getAttribute('data-mode')).toBe('light')
  })

  it('defaults to system when nothing is stored', () => {
    expect(getModePreference()).toBe('system')
  })

  it('reads the stored preference before any call, as the pre-paint script applied it', () => {
    localStorage.setItem(STORAGE_KEYS.mode, 'dark')
    expect(getModePreference()).toBe('dark')
  })

  it('keeps the preference it applied when storage refuses the write', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    })
    try {
      setMode('dark')
      expect(getModePreference()).toBe('dark')
      expect(localStorage.getItem(STORAGE_KEYS.mode)).toBeNull()
    } finally {
      vi.restoreAllMocks()
    }
  })

  it('keeps the preference this document wears when another tab stores another', () => {
    setMode('light')
    localStorage.setItem(STORAGE_KEYS.mode, 'dark')
    expect(getModePreference()).toBe('light')
    expect(getMode()).toBe('light')
  })
})

describe('readMode / watchMode', () => {
  it('reads the preference and the applied mode together', () => {
    const media = stubMatchMedia(true)
    setMode('system')
    expect(readMode()).toEqual({ preference: 'system', mode: 'dark' })

    media.matches = false
    media.emit()
    expect(readMode()).toEqual({ preference: 'system', mode: 'light' })
  })

  it('returns the same reading until the preference or the mode changes', () => {
    setMode('dark')
    const first = readMode()
    expect(readMode()).toBe(first)
    setMode('dark')
    expect(readMode()).toBe(first)
    setMode('light')
    expect(readMode()).not.toBe(first)
  })

  it('reads system and light where nothing is stored or applied', () => {
    expect(readMode()).toEqual(SERVER_MODE)
    expect(SERVER_MODE).toEqual({ preference: 'system', mode: 'light' })
  })

  it('calls a listener after each setMode, with the reading already new', () => {
    const seen: string[] = []
    const release = watchMode(() => seen.push(`${readMode().preference}/${readMode().mode}`))
    try {
      setMode('dark')
      setMode('light')
      expect(seen).toEqual(['dark/dark', 'light/light'])
    } finally {
      release()
    }
  })

  it('calls a listener when the OS changes while system is applied, and not after', () => {
    const media = stubMatchMedia(false)
    setMode('system')
    const listener = vi.fn()
    const release = watchMode(listener)
    try {
      media.matches = true
      media.emit()
      expect(listener).toHaveBeenCalledTimes(1)
      expect(readMode()).toEqual({ preference: 'system', mode: 'dark' })

      setMode('light')
      listener.mockClear()
      media.emit()
      expect(listener).not.toHaveBeenCalled()
    } finally {
      release()
    }
  })

  it('stops calling a listener once it is released', () => {
    const listener = vi.fn()
    watchMode(listener)()
    setMode('dark')
    expect(listener).not.toHaveBeenCalled()
  })

  it('hears the mode hydration applies', () => {
    localStorage.setItem(STORAGE_KEYS.mode, 'dark')
    const listener = vi.fn()
    const release = watchMode(listener)
    try {
      hydrateTheme('pastel', INSTALLED)
      expect(listener).toHaveBeenCalled()
      expect(readMode()).toEqual({ preference: 'dark', mode: 'dark' })
    } finally {
      release()
    }
  })
})

describe('scope overrides', () => {
  it('sets and clears the density default', () => {
    setDensityDefault('compact')
    expect(html().getAttribute('data-density')).toBe('compact')
    setDensityDefault(null)
    expect(html().hasAttribute('data-density')).toBe(false)
    expect(localStorage.getItem(STORAGE_KEYS.density)).toBeNull()
  })

  it('sets and clears the motion temperament', () => {
    setMotionTemperament('none')
    expect(html().getAttribute('data-motion')).toBe('none')
    setMotionTemperament(null)
    expect(html().hasAttribute('data-motion')).toBe(false)
  })
})

describe('appendThemeCSS', () => {
  const BLOCK = '[data-system="pastel"][data-palette="petrol"] { --pm-bg-app: #fff; }'

  it('installs a pairing block once per pair id', () => {
    expect(hasPairingCSS('pastel/petrol')).toBe(false)

    appendThemeCSS(BLOCK, 'pastel/petrol')
    appendThemeCSS(BLOCK, 'pastel/petrol')

    expect(hasPairingCSS('pastel/petrol')).toBe(true)
    expect(document.querySelectorAll('style[data-pm-pairing]')).toHaveLength(1)
  })

  it('keeps pairings apart by id', () => {
    appendThemeCSS(BLOCK, 'pastel/petrol')
    appendThemeCSS(BLOCK, 'terminal/amethyst')

    expect(document.querySelectorAll('style[data-pm-pairing]')).toHaveLength(2)
    expect(hasPairingCSS('terminal/amethyst')).toBe(true)
    expect(hasPairingCSS('terminal/orchid')).toBe(false)
  })

  it('inserts next to the eager sheet, not after the application’s styles', () => {
    // The eager sheet is prepended so app CSS overrides it. Appended at the end
    // of <head>, a lazy pairing would override app CSS instead.
    const appStyles = document.createElement('link')
    appStyles.rel = 'stylesheet'
    document.head.append(appStyles)

    installThemeCSS('[data-system="pastel"][data-palette="amethyst"] { --pm-bg-app: #eee; }')
    appendThemeCSS(BLOCK, 'pastel/petrol')

    const base = document.getElementById('pm-themes')
    expect(base?.nextSibling).toBe(document.querySelector('style[data-pm-pairing]'))
    expect(document.head.lastChild).toBe(appStyles)
  })
})

describe('a nonce on the sheets', () => {
  const EAGER = '[data-system="pastel"][data-palette="amethyst"] { --pm-bg-app: #eee; }'
  const BLOCK = '[data-system="pastel"][data-palette="petrol"] { --pm-bg-app: #fff; }'
  const eager = () => document.getElementById('pm-themes')
  const pairing = () => document.querySelector('style[data-pm-pairing]')

  /** The element Vite writes into `<head>` when its `html.cspNonce` is set. */
  const viteMeta = (nonce: string) => {
    const meta = document.createElement('meta')
    meta.setAttribute('property', 'csp-nonce')
    meta.setAttribute('nonce', nonce)
    document.head.append(meta)
  }

  it('writes the nonce it is given on each sheet', () => {
    installThemeCSS(EAGER, { nonce: 'n0nce' })
    appendThemeCSS(BLOCK, 'pastel/petrol', { nonce: 'n0nce' })

    expect(eager()?.getAttribute('nonce')).toBe('n0nce')
    expect(pairing()?.getAttribute('nonce')).toBe('n0nce')
  })

  it('takes the nonce of the page’s csp-nonce meta when it is given none', () => {
    viteMeta('fr0m-meta')
    installThemeCSS(EAGER)
    appendThemeCSS(BLOCK, 'pastel/petrol')

    expect(eager()?.getAttribute('nonce')).toBe('fr0m-meta')
    expect(pairing()?.getAttribute('nonce')).toBe('fr0m-meta')
  })

  it('prefers the nonce it is given to the meta’s', () => {
    viteMeta('fr0m-meta')
    installThemeCSS(EAGER, { nonce: 'g1ven' })

    expect(eager()?.getAttribute('nonce')).toBe('g1ven')
  })

  it('writes no nonce on a page that has none', () => {
    installThemeCSS(EAGER)
    appendThemeCSS(BLOCK, 'pastel/petrol')

    expect(eager()?.hasAttribute('nonce')).toBe(false)
    expect(pairing()?.hasAttribute('nonce')).toBe(false)
  })

  it('keeps the nonce a sheet was written with when its text is replaced', () => {
    installThemeCSS(EAGER, { nonce: 'f1rst' })
    installThemeCSS(BLOCK, { nonce: 's3cond' })

    expect(document.querySelectorAll('#pm-themes')).toHaveLength(1)
    expect(eager()?.getAttribute('nonce')).toBe('f1rst')
    expect(eager()?.textContent).toBe(BLOCK)
  })
})

describe('hydrateTheme', () => {
  it('re-applies the stored pairing and re-attaches the OS listener', () => {
    const media = stubMatchMedia(false)
    localStorage.setItem(STORAGE_KEYS.system, 'terminal')
    localStorage.setItem(STORAGE_KEYS.palette, 'orchid')
    localStorage.setItem(STORAGE_KEYS.density, 'comfortable')
    localStorage.setItem(STORAGE_KEYS.motion, 'expressive')

    hydrateTheme('pastel', INSTALLED)

    expect(html().getAttribute('data-system')).toBe('terminal')
    expect(html().getAttribute('data-palette')).toBe('orchid')
    expect(html().getAttribute('data-density')).toBe('comfortable')
    expect(html().getAttribute('data-motion')).toBe('expressive')

    // The pre-paint script cannot subscribe, so hydration does.
    media.matches = true
    media.emit()
    expect(html().getAttribute('data-mode')).toBe('dark')
  })

  it('falls back to the given system, with that system’s default palette', () => {
    stubMatchMedia(false)
    hydrateTheme('terminal', INSTALLED)

    expect(html().getAttribute('data-system')).toBe('terminal')
    expect(html().getAttribute('data-palette')).toBe('petrol')
    // A fallback is not a preference, so a later default change reaches them.
    expect(localStorage.getItem(STORAGE_KEYS.system)).toBeNull()
    expect(localStorage.getItem(STORAGE_KEYS.palette)).toBeNull()
  })

  it('gives a stored system without a stored palette that system’s default', () => {
    stubMatchMedia(false)
    localStorage.setItem(STORAGE_KEYS.system, 'terminal')

    hydrateTheme('pastel', INSTALLED)

    expect(html().getAttribute('data-system')).toBe('terminal')
    expect(html().getAttribute('data-palette')).toBe('petrol')
  })

  it('falls back completely and clears the pairing when the stored system is missing', () => {
    stubMatchMedia(false)
    localStorage.setItem(STORAGE_KEYS.system, 'ghost')
    localStorage.setItem(STORAGE_KEYS.palette, 'petrol')

    hydrateTheme('pastel', INSTALLED)

    expect(html().getAttribute('data-system')).toBe('pastel')
    // Not `petrol`, which was chosen for a pairing that no longer exists.
    expect(html().getAttribute('data-palette')).toBe('amethyst')
    // Cleared, or the pre-paint script would reapply it on every load.
    expect(localStorage.getItem(STORAGE_KEYS.system)).toBeNull()
    expect(localStorage.getItem(STORAGE_KEYS.palette)).toBeNull()
  })

  it('replaces a stale palette with the current system’s default and keeps the system', () => {
    stubMatchMedia(false)
    localStorage.setItem(STORAGE_KEYS.system, 'terminal')
    localStorage.setItem(STORAGE_KEYS.palette, 'ghost')

    hydrateTheme('pastel', INSTALLED)

    expect(html().getAttribute('data-system')).toBe('terminal')
    expect(html().getAttribute('data-palette')).toBe('petrol')
    expect(localStorage.getItem(STORAGE_KEYS.system)).toBe('terminal')
    expect(localStorage.getItem(STORAGE_KEYS.palette)).toBeNull()
  })

  it('keeps a stored cross-pairing that is installed', () => {
    stubMatchMedia(false)
    localStorage.setItem(STORAGE_KEYS.system, 'terminal')
    localStorage.setItem(STORAGE_KEYS.palette, 'amethyst')

    hydrateTheme('pastel', INSTALLED)

    expect(html().getAttribute('data-system')).toBe('terminal')
    expect(html().getAttribute('data-palette')).toBe('amethyst')
    expect(localStorage.getItem(STORAGE_KEYS.palette)).toBe('amethyst')
  })

  it('drops both attributes when a stale name has no fallback to take its place', () => {
    stubMatchMedia(false)
    html().setAttribute('data-system', 'ghost')
    html().setAttribute('data-palette', 'petrol')
    localStorage.setItem(STORAGE_KEYS.system, 'ghost')

    hydrateTheme(undefined, INSTALLED)

    expect(html().hasAttribute('data-system')).toBe(false)
    expect(html().hasAttribute('data-palette')).toBe(false)
  })

  it('validates nothing when the installed catalogue is withheld', () => {
    stubMatchMedia(false)
    localStorage.setItem(STORAGE_KEYS.system, 'ghost')
    localStorage.setItem(STORAGE_KEYS.palette, 'phantom')

    hydrateTheme('pastel')

    expect(html().getAttribute('data-system')).toBe('ghost')
    expect(html().getAttribute('data-palette')).toBe('phantom')
    expect(localStorage.getItem(STORAGE_KEYS.system)).toBe('ghost')
  })
})

/**
 * A system's `defaultMode` is the mode preference of a reader who has not
 * chosen one. Hydration applies it and never stores it, so a later change of
 * the default, or a switch of system, still reaches that reader.
 */
describe('hydrateTheme: the mode of a reader who has not chosen one', () => {
  it('applies a dark default and stores nothing', () => {
    stubMatchMedia(false)
    hydrateTheme('terminal', WITH_MODES)

    expect(html().getAttribute('data-mode')).toBe('dark')
    expect(getModePreference()).toBe('dark')
    expect(readMode()).toEqual({ preference: 'dark', mode: 'dark' })
    expect(localStorage.getItem(STORAGE_KEYS.mode)).toBeNull()
  })

  it('follows the device and its changes under a `system` default, and stores nothing', () => {
    const media = stubMatchMedia(false)
    hydrateTheme('pastel', WITH_MODES)
    expect(readMode()).toEqual({ preference: 'system', mode: 'light' })

    media.matches = true
    media.emit()
    expect(readMode()).toEqual({ preference: 'system', mode: 'dark' })
    expect(localStorage.getItem(STORAGE_KEYS.mode)).toBeNull()
  })

  it('does not follow the device under a light default', () => {
    const media = stubMatchMedia(true)
    hydrateTheme('pastel', { ...INSTALLED, modes: { pastel: 'light' } })
    expect(readMode()).toEqual({ preference: 'light', mode: 'light' })

    media.matches = false
    media.emit()
    media.matches = true
    media.emit()
    expect(html().getAttribute('data-mode')).toBe('light')
  })

  it('applies the default of the system it falls back to, and of a stored system', () => {
    stubMatchMedia(false)
    localStorage.setItem(STORAGE_KEYS.system, 'terminal')
    hydrateTheme('pastel', WITH_MODES)
    expect(readMode()).toEqual({ preference: 'dark', mode: 'dark' })

    teardownTheme()
    localStorage.setItem(STORAGE_KEYS.system, 'ghost')
    hydrateTheme('pastel', WITH_MODES)
    expect(html().getAttribute('data-system')).toBe('pastel')
    expect(readMode()).toEqual({ preference: 'system', mode: 'light' })
  })

  it('applies a stored choice over the default', () => {
    stubMatchMedia(false)
    localStorage.setItem(STORAGE_KEYS.mode, 'light')
    hydrateTheme('terminal', WITH_MODES)

    expect(readMode()).toEqual({ preference: 'light', mode: 'light' })
    expect(localStorage.getItem(STORAGE_KEYS.mode)).toBe('light')
  })

  it('applies a stored `system` over a dark default, as a returning reader stored it', () => {
    stubMatchMedia(false)
    localStorage.setItem(STORAGE_KEYS.mode, 'system')
    hydrateTheme('terminal', WITH_MODES)

    expect(readMode()).toEqual({ preference: 'system', mode: 'light' })
  })

  it('stores a choice the reader makes after the default, which then wins', () => {
    stubMatchMedia(false)
    hydrateTheme('terminal', WITH_MODES)
    setMode('system')

    expect(localStorage.getItem(STORAGE_KEYS.mode)).toBe('system')
    teardownTheme()
    hydrateTheme('terminal', WITH_MODES)
    expect(readMode()).toEqual({ preference: 'system', mode: 'light' })
  })

  it('applies the default again when hydration repeats, and stores nothing', () => {
    stubMatchMedia(false)
    hydrateTheme('terminal', WITH_MODES)
    hydrateTheme('terminal', WITH_MODES)

    expect(readMode()).toEqual({ preference: 'dark', mode: 'dark' })
    expect(localStorage.getItem(STORAGE_KEYS.mode)).toBeNull()
  })

  it('keeps a catalogue without default modes following the device, and stores nothing', () => {
    const media = stubMatchMedia(false)
    hydrateTheme('terminal', INSTALLED)
    expect(readMode()).toEqual({ preference: 'system', mode: 'light' })

    media.matches = true
    media.emit()
    expect(html().getAttribute('data-mode')).toBe('dark')
    expect(localStorage.getItem(STORAGE_KEYS.mode)).toBeNull()

    // The catalogue names no mode, so a switch of system leaves the mode as it is.
    const listener = vi.fn()
    const release = watchMode(listener)
    try {
      setSystem('pastel')
      expect(listener).not.toHaveBeenCalled()
      expect(readMode()).toEqual({ preference: 'system', mode: 'dark' })
    } finally {
      release()
    }
  })

  it('reads `system` before any hydration, where it knows no default', () => {
    stubMatchMedia(false)
    html().setAttribute('data-system', 'terminal')
    expect(getModePreference()).toBe('system')
  })
})

/**
 * `hydrateMode` is hydration's mode step alone, for a page that names its
 * pairing in its markup and has no catalogue to hand the runtime, such as a
 * page with no build. It is given the systems' default modes and nothing else.
 */
describe('hydrateMode', () => {
  const MODES = { terminal: 'dark' } as const

  it('applies a dark default with nothing stored, and stores nothing', () => {
    stubMatchMedia(false)
    html().setAttribute('data-system', 'terminal')
    hydrateMode(MODES)

    expect(readMode()).toEqual({ preference: 'dark', mode: 'dark' })
    expect(getModePreference()).toBe('dark')
    expect(localStorage.getItem(STORAGE_KEYS.mode)).toBeNull()
  })

  it('follows the device and its changes for a system the map does not name', () => {
    const media = stubMatchMedia(false)
    html().setAttribute('data-system', 'pastel')
    hydrateMode(MODES)
    expect(readMode()).toEqual({ preference: 'system', mode: 'light' })

    media.matches = true
    media.emit()
    expect(readMode()).toEqual({ preference: 'system', mode: 'dark' })
    expect(localStorage.getItem(STORAGE_KEYS.mode)).toBeNull()
  })

  it('applies a stored choice over the default, and follows the device for a stored `system`', () => {
    const media = stubMatchMedia(false)
    html().setAttribute('data-system', 'terminal')
    localStorage.setItem(STORAGE_KEYS.mode, 'light')
    hydrateMode(MODES)
    expect(readMode()).toEqual({ preference: 'light', mode: 'light' })

    teardownTheme()
    localStorage.setItem(STORAGE_KEYS.mode, 'system')
    hydrateMode(MODES)
    expect(readMode()).toEqual({ preference: 'system', mode: 'light' })
    media.matches = true
    media.emit()
    expect(readMode()).toEqual({ preference: 'system', mode: 'dark' })
  })

  it('reads the system on `<html>`, where the pre-paint script wrote a stored one', () => {
    stubMatchMedia(false)
    html().setAttribute('data-system', 'pastel')
    localStorage.setItem(STORAGE_KEYS.system, 'terminal')
    new Function(prepaintScript({ modes: MODES }))()
    const painted = html().getAttribute('data-mode')
    hydrateMode(MODES)

    expect(painted).toBe('dark')
    expect(readMode()).toEqual({ preference: 'dark', mode: 'dark' })
  })

  it('judges no stored system or palette stale, and leaves the pairing as it is', () => {
    stubMatchMedia(false)
    html().setAttribute('data-system', 'ghost')
    html().setAttribute('data-palette', 'phantom')
    localStorage.setItem(STORAGE_KEYS.system, 'ghost')
    localStorage.setItem(STORAGE_KEYS.palette, 'phantom')
    localStorage.setItem(LEGACY_KEY, 'terminal')

    hydrateMode(MODES)

    expect(html().getAttribute('data-system')).toBe('ghost')
    expect(html().getAttribute('data-palette')).toBe('phantom')
    expect(localStorage.getItem(STORAGE_KEYS.system)).toBe('ghost')
    expect(localStorage.getItem(STORAGE_KEYS.palette)).toBe('phantom')
    expect(localStorage.getItem(LEGACY_KEY)).toBe('terminal')
    expect(readMode()).toEqual({ preference: 'system', mode: 'light' })
  })

  it('tells setSystem the default modes, as hydration does', () => {
    stubMatchMedia(false)
    html().setAttribute('data-system', 'pastel')
    hydrateMode(MODES)
    setSystem('terminal')

    expect(readMode()).toEqual({ preference: 'dark', mode: 'dark' })
    expect(localStorage.getItem(STORAGE_KEYS.mode)).toBeNull()
  })

  /** For each default and each device: the mode the built script paints is the one it applies. */
  describe('applies the mode the pre-paint script painted, for a reader who stored nothing', () => {
    for (const defaultMode of ['dark', 'light', 'system'] as const) {
      for (const dark of [false, true]) {
        it(`a ${defaultMode} default on ${dark ? 'a dark' : 'a light'} device`, () => {
          stubMatchMedia(dark)
          const modes = { terminal: defaultMode, pastel: 'system' } as const
          html().setAttribute('data-system', 'terminal')

          new Function(prepaintScript({ modes }))()
          const painted = html().getAttribute('data-mode')
          hydrateMode(modes)

          expect(html().getAttribute('data-mode')).toBe(painted)
          expect(getModePreference()).toBe(defaultMode)
          expect(localStorage.getItem(STORAGE_KEYS.mode)).toBeNull()
        })
      }
    }
  })
})

describe('setSystem and the mode of a reader who has not chosen one', () => {
  it('moves an unstored mode to the new system’s default, and stores none', () => {
    const media = stubMatchMedia(false)
    hydrateTheme('pastel', WITH_MODES)
    const listener = vi.fn()
    const release = watchMode(listener)
    try {
      setSystem('terminal')
      expect(readMode()).toEqual({ preference: 'dark', mode: 'dark' })
      expect(listener).toHaveBeenCalled()

      setSystem('pastel')
      expect(readMode()).toEqual({ preference: 'system', mode: 'light' })
      media.matches = true
      media.emit()
      expect(html().getAttribute('data-mode')).toBe('dark')
      expect(localStorage.getItem(STORAGE_KEYS.mode)).toBeNull()
    } finally {
      release()
    }
  })

  it('keeps a mode the reader chose', () => {
    stubMatchMedia(false)
    hydrateTheme('pastel', WITH_MODES)
    setMode('light')
    setSystem('terminal')

    expect(readMode()).toEqual({ preference: 'light', mode: 'light' })
  })

  it('keeps a stored mode', () => {
    stubMatchMedia(false)
    localStorage.setItem(STORAGE_KEYS.mode, 'system')
    hydrateTheme('pastel', WITH_MODES)
    setSystem('terminal')

    expect(readMode()).toEqual({ preference: 'system', mode: 'light' })
  })
})

/**
 * The legacy key holds one name; a pairing stores two. Hydration migrates it
 * once, because the pre-paint script has no room. A legacy visitor sees the
 * fallback on the first reload and their choice after that.
 */
describe('hydrateTheme: the pm-theme migration', () => {
  it('reads the old name as a system and takes that system’s default palette', () => {
    stubMatchMedia(false)
    localStorage.setItem(LEGACY_KEY, 'terminal')

    hydrateTheme('pastel', INSTALLED)

    expect(html().getAttribute('data-system')).toBe('terminal')
    expect(html().getAttribute('data-palette')).toBe('petrol')
    expect(localStorage.getItem(STORAGE_KEYS.system)).toBe('terminal')
    expect(localStorage.getItem(STORAGE_KEYS.palette)).toBe('petrol')
    // Removed, or the migration runs on every load.
    expect(localStorage.getItem(LEGACY_KEY)).toBeNull()
  })

  it('leaves an already-migrated choice alone', () => {
    stubMatchMedia(false)
    localStorage.setItem(STORAGE_KEYS.system, 'terminal')
    localStorage.setItem(STORAGE_KEYS.palette, 'amethyst')
    localStorage.setItem(LEGACY_KEY, 'pastel')

    hydrateTheme('pastel', INSTALLED)

    expect(html().getAttribute('data-system')).toBe('terminal')
    expect(html().getAttribute('data-palette')).toBe('amethyst')
  })

  it('treats a legacy name that no longer exists as stale, not as a migration', () => {
    stubMatchMedia(false)
    localStorage.setItem(LEGACY_KEY, 'ghost')

    hydrateTheme('pastel', INSTALLED)

    expect(html().getAttribute('data-system')).toBe('pastel')
    expect(html().getAttribute('data-palette')).toBe('amethyst')
    expect(localStorage.getItem(STORAGE_KEYS.system)).toBeNull()
    expect(localStorage.getItem(LEGACY_KEY)).toBeNull()
  })

  it('keeps the legacy key when there is no catalogue to migrate against', () => {
    // Without the catalogue the migration cannot finish, so the key must stay.
    stubMatchMedia(false)
    localStorage.setItem(LEGACY_KEY, 'terminal')

    hydrateTheme('pastel')

    expect(localStorage.getItem(LEGACY_KEY)).toBe('terminal')
    expect(localStorage.getItem(STORAGE_KEYS.system)).toBeNull()
  })
})

describe('PREPAINT_SCRIPT', () => {
  it('stays under the 500-byte budget, because it blocks parsing', () => {
    expect(PREPAINT_SCRIPT.length).toBeLessThanOrEqual(500)
  })

  it('is built from the same keys and attributes the module writes', () => {
    for (const key of Object.values(STORAGE_KEYS)) {
      expect(PREPAINT_SCRIPT).toContain(key)
    }
    for (const attr of ATTRS) {
      expect(PREPAINT_SCRIPT).toContain(attr)
    }
  })

  it('resolves the pairing and mode before paint, and never throws', () => {
    stubMatchMedia(true)
    localStorage.setItem(STORAGE_KEYS.system, 'terminal')
    localStorage.setItem(STORAGE_KEYS.palette, 'orchid')
    localStorage.setItem(STORAGE_KEYS.mode, 'system')

    new Function(PREPAINT_SCRIPT)()

    expect(html().getAttribute('data-system')).toBe('terminal')
    expect(html().getAttribute('data-palette')).toBe('orchid')
    expect(html().getAttribute('data-mode')).toBe('dark')
  })

  it('ignores the legacy key, because hydration does the migration', () => {
    stubMatchMedia(false)
    localStorage.setItem(LEGACY_KEY, 'terminal')

    new Function(PREPAINT_SCRIPT)()

    expect(html().hasAttribute('data-system')).toBe(false)
    expect(PREPAINT_SCRIPT).not.toContain(LEGACY_KEY)
  })

  describe('applies the device’s scheme where storage is blocked', () => {
    for (const [storage, block] of Object.entries(BLOCKED)) {
      for (const dark of [false, true]) {
        it(`storage that ${storage}, on ${dark ? 'a dark' : 'a light'} device`, () => {
          stubMatchMedia(dark)
          block()
          expect(() => new Function(PREPAINT_SCRIPT)()).not.toThrow()
          expect(html().getAttribute('data-mode')).toBe(dark ? 'dark' : 'light')
          for (const attr of ['data-system', 'data-palette', 'data-density', 'data-motion']) {
            expect(html().hasAttribute(attr), attr).toBe(false)
          }
        })
      }
    }
  })

  it('follows the device for a reader who stored no mode, whatever the system', () => {
    stubMatchMedia(false)
    html().setAttribute('data-system', 'terminal')
    new Function(PREPAINT_SCRIPT)()
    expect(html().getAttribute('data-mode')).toBe('light')
  })
})

/** Each house system's `defaultMode`, read from `design/systems/`. */
function houseModes(): Record<string, 'light' | 'dark' | 'system'> {
  const dir = resolve(process.cwd(), 'design/systems')
  return Object.fromEntries(
    readdirSync(dir)
      .filter((file) => file.endsWith('.json'))
      .map((file) => {
        const system = JSON.parse(readFileSync(join(dir, file), 'utf8')) as {
          name: string
          defaultMode: 'light' | 'dark' | 'system'
        }
        return [system.name, system.defaultMode]
      }),
  )
}

describe('prepaintScript', () => {
  it('is PREPAINT_SCRIPT when every system follows the device', () => {
    expect(prepaintScript()).toBe(PREPAINT_SCRIPT)
    expect(prepaintScript({ modes: { pastel: 'system' }, system: 'pastel' })).toBe(PREPAINT_SCRIPT)
  })

  it('stays under its own budget for the house catalogue, because it blocks parsing', () => {
    // The script grows by one entry per system whose default is `light` or `dark`. The house
    // catalogue's script is held at 600 bytes, the constant's 500 and room for the lookup.
    const script = prepaintScript({ modes: houseModes(), system: 'plain' })
    expect(script).not.toBe(PREPAINT_SCRIPT)
    expect(script.length).toBeLessThanOrEqual(600)
  })

  it('grows by each system’s name and mode, and nothing more', () => {
    const one = prepaintScript({ modes: { terminal: 'dark' } })
    const two = prepaintScript({ modes: { terminal: 'dark', pastel: 'light' } })
    expect(two.length - one.length).toBe(JSON.stringify({ pastel: 'light' }).length - 1)
  })

  /**
   * For each default and each device: a first visit, nothing stored, run the
   * built script as the page would, then hydration as the application would.
   * The mode the script painted is the mode hydration applies.
   */
  describe('paints the mode hydration then applies, for a reader who stored nothing', () => {
    for (const defaultMode of ['dark', 'light', 'system'] as const) {
      for (const dark of [false, true]) {
        const device = dark ? 'a dark device' : 'a light device'
        it(`a ${defaultMode} default on ${device}`, () => {
          stubMatchMedia(dark)
          const catalogue: InstalledCatalogue = {
            ...INSTALLED,
            modes: { terminal: defaultMode, pastel: 'system' },
          }
          html().setAttribute('data-system', 'terminal')

          new Function(prepaintScript({ modes: catalogue.modes, system: 'pastel' }))()
          const painted = html().getAttribute('data-mode')
          hydrateTheme('terminal', catalogue)

          const expected = defaultMode === 'system' ? (dark ? 'dark' : 'light') : defaultMode
          expect(painted).toBe(expected)
          expect(html().getAttribute('data-mode')).toBe(painted)
          expect(localStorage.getItem(STORAGE_KEYS.mode)).toBeNull()
        })
      }
    }
  })

  it('reads the stored system first, then the markup’s, then the fallback', () => {
    stubMatchMedia(false)
    const script = prepaintScript({ modes: WITH_MODES.modes, system: 'terminal' })

    new Function(script)()
    expect(html().getAttribute('data-mode')).toBe('dark')

    html().setAttribute('data-system', 'pastel')
    new Function(script)()
    expect(html().getAttribute('data-mode')).toBe('light')

    localStorage.setItem(STORAGE_KEYS.system, 'terminal')
    new Function(script)()
    expect(html().getAttribute('data-mode')).toBe('dark')
  })

  it('applies a stored mode over every default', () => {
    stubMatchMedia(true)
    localStorage.setItem(STORAGE_KEYS.mode, 'light')
    html().setAttribute('data-system', 'terminal')
    new Function(prepaintScript({ modes: WITH_MODES.modes }))()
    expect(html().getAttribute('data-mode')).toBe('light')
  })

  it('follows the device for a system the map does not name, a property name included', () => {
    stubMatchMedia(true)
    const script = prepaintScript({ modes: { terminal: 'light' } })
    for (const system of ['pastel', 'constructor', 'toString']) {
      html().setAttribute('data-system', system)
      new Function(script)()
      expect(html().getAttribute('data-mode'), system).toBe('dark')
    }
  })

  it('cannot close the inline script it is written into', () => {
    const script = prepaintScript({ modes: { '</script>': 'dark' }, system: '</script>' })
    expect(script).not.toContain('</script>')
    expect(() => new Function(script)()).not.toThrow()
  })

  /**
   * Where storage is blocked nothing is stored, so the script paints what a first visit paints:
   * the default of the system the markup names, and the device's scheme for a system that
   * follows it. Hydration then applies the same.
   */
  describe('paints the system’s default where storage is blocked, as hydration does', () => {
    for (const [storage, block] of Object.entries(BLOCKED)) {
      for (const dark of [false, true]) {
        const device = dark ? 'a dark device' : 'a light device'
        it(`storage that ${storage}, on ${device}`, () => {
          stubMatchMedia(dark)
          block()
          // Terminal opens dark, and pastel follows the device.
          for (const system of ['terminal', 'pastel'] as const) {
            teardownTheme()
            for (const attr of ATTRS) html().removeAttribute(attr)
            html().setAttribute('data-system', system)
            const painted = system === 'terminal' || dark ? 'dark' : 'light'

            const script = prepaintScript({ modes: WITH_MODES.modes, system })
            expect(() => new Function(script)(), system).not.toThrow()
            expect(html().getAttribute('data-mode'), system).toBe(painted)

            hydrateTheme(system, WITH_MODES)
            expect(readMode(), system).toEqual({
              preference: system === 'terminal' ? 'dark' : 'system',
              mode: painted,
            })
          }
        })
      }
    }
  })
})

/**
 * A `storage` name keeps one application's stored choice apart from another's
 * on the same origin. Hydration takes the name, the setters write under the
 * name the page hydrated with, and the pre-paint script built with it reads
 * the same keys.
 */
describe('a named storage', () => {
  const CAIRN = { storage: 'cairn' } as const
  const named = (key: string, storage = 'cairn') => `${storage}:${key}`

  it('stores every setter’s choice under the name the page hydrated with', () => {
    stubMatchMedia(false)
    hydrateTheme('pastel', INSTALLED, CAIRN)
    setSystem('terminal')
    setPalette('orchid')
    setMode('dark')
    setDensityDefault('compact')
    setMotionTemperament('none')

    expect(localStorage.getItem(named(STORAGE_KEYS.system))).toBe('terminal')
    expect(localStorage.getItem(named(STORAGE_KEYS.palette))).toBe('orchid')
    expect(localStorage.getItem(named(STORAGE_KEYS.mode))).toBe('dark')
    expect(localStorage.getItem(named(STORAGE_KEYS.density))).toBe('compact')
    expect(localStorage.getItem(named(STORAGE_KEYS.motion))).toBe('none')
    for (const key of Object.values(STORAGE_KEYS)) expect(localStorage.getItem(key), key).toBeNull()

    setDensityDefault(null)
    setMotionTemperament(null)
    expect(localStorage.getItem(named(STORAGE_KEYS.density))).toBeNull()
    expect(localStorage.getItem(named(STORAGE_KEYS.motion))).toBeNull()
  })

  it('reads every choice under its name, and none of the unscoped keys', () => {
    stubMatchMedia(false)
    for (const key of Object.values(STORAGE_KEYS)) localStorage.setItem(key, 'unscoped')
    localStorage.setItem(named(STORAGE_KEYS.system), 'terminal')
    localStorage.setItem(named(STORAGE_KEYS.palette), 'orchid')
    localStorage.setItem(named(STORAGE_KEYS.mode), 'dark')
    localStorage.setItem(named(STORAGE_KEYS.density), 'comfortable')
    localStorage.setItem(named(STORAGE_KEYS.motion), 'expressive')

    hydrateTheme('pastel', INSTALLED, CAIRN)

    expect(html().getAttribute('data-system')).toBe('terminal')
    expect(html().getAttribute('data-palette')).toBe('orchid')
    expect(html().getAttribute('data-density')).toBe('comfortable')
    expect(html().getAttribute('data-motion')).toBe('expressive')
    expect(readMode()).toEqual({ preference: 'dark', mode: 'dark' })
  })

  it('clears a stale name under its own name and leaves the unscoped keys', () => {
    stubMatchMedia(false)
    localStorage.setItem(STORAGE_KEYS.system, 'ghost')
    localStorage.setItem(named(STORAGE_KEYS.system), 'ghost')
    localStorage.setItem(named(STORAGE_KEYS.palette), 'petrol')

    hydrateTheme('pastel', INSTALLED, CAIRN)

    expect(html().getAttribute('data-system')).toBe('pastel')
    expect(localStorage.getItem(named(STORAGE_KEYS.system))).toBeNull()
    expect(localStorage.getItem(named(STORAGE_KEYS.palette))).toBeNull()
    expect(localStorage.getItem(STORAGE_KEYS.system)).toBe('ghost')
  })

  it('keeps two names, and the unscoped keys, from seeing each other’s choice', () => {
    stubMatchMedia(false)
    hydrateTheme('pastel', WITH_MODES, CAIRN)
    setSystem('terminal')
    setMode('light')

    teardownTheme()
    for (const attr of ATTRS) html().removeAttribute(attr)
    hydrateTheme('pastel', WITH_MODES, { storage: 'tracker' })
    expect(html().getAttribute('data-system')).toBe('pastel')
    expect(readMode()).toEqual({ preference: 'system', mode: 'light' })
    setSystem('terminal')
    expect(readMode()).toEqual({ preference: 'dark', mode: 'dark' })

    teardownTheme()
    for (const attr of ATTRS) html().removeAttribute(attr)
    hydrateTheme('pastel', WITH_MODES)
    expect(html().getAttribute('data-system')).toBe('pastel')
    expect(readMode()).toEqual({ preference: 'system', mode: 'light' })

    expect(localStorage.getItem(named(STORAGE_KEYS.mode))).toBe('light')
    expect(localStorage.getItem(named(STORAGE_KEYS.system, 'tracker'))).toBe('terminal')
    expect(localStorage.getItem(named(STORAGE_KEYS.mode, 'tracker'))).toBeNull()
  })

  it('reads and writes the mode under the name hydrateMode is given', () => {
    stubMatchMedia(false)
    html().setAttribute('data-system', 'terminal')
    localStorage.setItem(STORAGE_KEYS.mode, 'dark')
    localStorage.setItem(named(STORAGE_KEYS.mode), 'light')

    hydrateMode({ terminal: 'dark' }, CAIRN)
    expect(readMode()).toEqual({ preference: 'light', mode: 'light' })

    setMode('system')
    expect(localStorage.getItem(named(STORAGE_KEYS.mode))).toBe('system')
    expect(localStorage.getItem(STORAGE_KEYS.mode)).toBe('dark')
  })

  it('migrates the legacy key only under the unscoped keys', () => {
    stubMatchMedia(false)
    localStorage.setItem(LEGACY_KEY, 'terminal')

    hydrateTheme('pastel', INSTALLED, CAIRN)

    expect(html().getAttribute('data-system')).toBe('pastel')
    expect(localStorage.getItem(named(STORAGE_KEYS.system))).toBeNull()
    expect(localStorage.getItem(STORAGE_KEYS.system)).toBeNull()
    // Kept for the unscoped page whose choice it may be.
    expect(localStorage.getItem(LEGACY_KEY)).toBe('terminal')
  })

  it('writes under the unscoped keys again after teardown', () => {
    hydrateTheme('pastel', INSTALLED, CAIRN)
    teardownTheme()
    setSystem('terminal')

    expect(localStorage.getItem(STORAGE_KEYS.system)).toBe('terminal')
    expect(localStorage.getItem(named(STORAGE_KEYS.system))).toBeNull()
  })

  it('builds the pre-paint script that reads the name’s keys, and only them', () => {
    stubMatchMedia(false)
    localStorage.setItem(STORAGE_KEYS.system, 'pastel')
    localStorage.setItem(STORAGE_KEYS.mode, 'light')
    localStorage.setItem(named(STORAGE_KEYS.system), 'terminal')
    localStorage.setItem(named(STORAGE_KEYS.palette), 'orchid')
    localStorage.setItem(named(STORAGE_KEYS.density), 'compact')
    localStorage.setItem(named(STORAGE_KEYS.motion), 'none')

    new Function(prepaintScript({ modes: WITH_MODES.modes, system: 'pastel', ...CAIRN }))()

    expect(html().getAttribute('data-system')).toBe('terminal')
    expect(html().getAttribute('data-palette')).toBe('orchid')
    expect(html().getAttribute('data-density')).toBe('compact')
    expect(html().getAttribute('data-motion')).toBe('none')
    // Terminal's default, because the unscoped `light` is another page's choice.
    expect(html().getAttribute('data-mode')).toBe('dark')

    localStorage.setItem(named(STORAGE_KEYS.mode), 'light')
    new Function(prepaintScript(CAIRN))()
    expect(html().getAttribute('data-mode')).toBe('light')
  })

  it('changes nothing in the script but the name before each key', () => {
    const house = { modes: houseModes(), system: 'plain' }
    const unname = (script: string) => script.replaceAll(`'cairn:pm-`, `'pm-`)

    expect(prepaintScript({ storage: undefined })).toBe(PREPAINT_SCRIPT)
    expect(unname(prepaintScript(CAIRN))).toBe(PREPAINT_SCRIPT)
    expect(unname(prepaintScript({ ...house, ...CAIRN }))).toBe(prepaintScript(house))
    expect(prepaintScript(CAIRN).length - PREPAINT_SCRIPT.length).toBe(5 * 'cairn:'.length)
  })

  it('refuses a name that is not a slug, because the script carries it', () => {
    for (const storage of ['Cairn', 'cairn app', "cairn'", '</script>', 'cairn:x', '-cairn', '']) {
      expect(() => prepaintScript({ storage }), storage).toThrow(
        `polymorph: storage ${JSON.stringify(storage)} is not a slug of lowercase letters, digits and hyphens`,
      )
    }
    expect(() => prepaintScript({ storage: 'demo-2' })).not.toThrow()
  })
})

describe('prepaintScriptHash', () => {
  /** The hash source a policy lists for `script`: its UTF-8 bytes' SHA-256, in base64. */
  const sourceOf = (script: string) =>
    `'sha256-${createHash('sha256').update(script, 'utf8').digest('base64')}'`

  it('is the hash of the script prepaintScript builds from the same options, byte for byte', () => {
    const cases = [
      {},
      { storage: 'cairn' },
      { modes: houseModes(), system: 'plain' },
      { modes: houseModes(), system: 'plain', storage: 'demo-2' },
      // A name outside ASCII is hashed as its UTF-8 bytes, as a browser hashes the script.
      { modes: { café: 'dark' as const, 'Ünter <b>': 'light' as const }, system: 'café' },
    ]
    for (const options of cases) {
      expect(prepaintScriptHash(options)).toBe(sourceOf(prepaintScript(options)))
    }
    expect(prepaintScriptHash()).toBe(sourceOf(PREPAINT_SCRIPT))
  })

  it('changes with any byte of the script', () => {
    const plain = prepaintScriptHash()
    expect(prepaintScriptHash({ storage: 'cairn' })).not.toBe(plain)
    expect(prepaintScriptHash({ modes: { terminal: 'dark' } })).not.toBe(plain)
    expect(prepaintScriptHash({ modes: { pastel: 'system' } })).toBe(plain)
  })

  it('is a source a policy reads: quoted, the algorithm, and 44 characters of base64', () => {
    expect(prepaintScriptHash()).toMatch(/^'sha256-[A-Za-z0-9+/]{43}='$/)
  })
})

describe('environment containment', () => {
  it('keeps every other module in the package free of DOM and node globals', () => {
    // The engine must run anywhere (build step, server, worker). Only
    // `runtime.ts` may use the DOM and only tests may use node. The tsconfig
    // allows both, so this test enforces it. `import.meta.url` is an http URL
    // under the Vite transform, so the walk starts from the workspace root.
    const dir = resolve(process.cwd(), 'packages/theme/src')
    const files = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(
      (file) => file.endsWith('.ts') && !file.endsWith('.d.ts') && !file.includes('.test.'),
    )
    expect(files, 'source tree not found — did the vitest root move?').toContain('runtime.ts')

    const stripComments = (source: string) =>
      source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')

    const domOffenders: string[] = []
    const nodeOffenders: string[] = []
    for (const file of files) {
      const source = stripComments(readFileSync(join(dir, file), 'utf8'))
      if (file !== 'runtime.ts' && /\b(document|window|localStorage|matchMedia)\b/.test(source)) {
        domOffenders.push(file)
      }
      if (/from ['"]node:/.test(source)) nodeOffenders.push(file)
    }
    expect(domOffenders, 'only runtime.ts may touch the DOM').toEqual([])
    expect(nodeOffenders, 'the engine must not depend on node').toEqual([])
  })
})

interface StubMedia {
  matches: boolean
  emit: () => void
}

function stubMatchMedia(matches: boolean): StubMedia {
  const listeners = new Set<() => void>()
  const media: StubMedia = {
    matches,
    emit: () => listeners.forEach((listener) => listener()),
  }
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return media.matches
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }))
  return media
}
