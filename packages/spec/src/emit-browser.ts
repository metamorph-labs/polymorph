import type { Options as FormatOptions } from 'prettier'

import { emitWith, type EmitOptions, type Formatter } from './emit-core'
import type { ScreenSpec } from './schema'
import type { TypeScript } from './typescript-api'
import type { NativePackage, NativePlatform } from './validate'

/**
 * Spec to code, in a page or a worker: the same emitters `emit.ts` runs in node, with nothing a
 * page lacks.
 *
 * The caller passes the formatter and TypeScript's compiler API, each as the page loads it:
 * Prettier's standalone build with its plugins for TypeScript, Vue and Angular's templates, and
 * `typescript`, which the emitters ask for only for an Angular, SwiftUI or Compose screen with
 * inputs. A native screen's member package, the contract a checkout reads from disk, is imported
 * as data the first time a screen of its platform is emitted, unless `options.native` holds one.
 * A page reads no Prettier config: it passes the options a project holds, or the output is what
 * Prettier writes with its defaults.
 * `packages/spec/src/browser-surface.test.ts` holds this entry to modules a page can load, and
 * `emit-browser.test.ts` holds its output to the node entry's.
 */

export {
  ELEMENTS_UNEMITTED,
  EMITTED_MARKER,
  IMPORT_SOURCE,
  SOLID_IMPORT_SOURCE,
  UnemittedFrameworkError,
} from './emit-core'
export type { EmitOptions, Formatter } from './emit-core'
export { LoweringError } from './lower'
export { MissingContractError, NativeContractError } from './emit-native'
export { MissingRegistryError } from './emit-vue'
export type { TypeScript } from './typescript-api'

/** What a page passes the emitters. */
export interface BrowserEmitTools {
  /** Prettier's standalone `format`, with the plugins bound. */
  format: Formatter
  /** TypeScript's compiler API, loaded on the first call. */
  typescript: () => Promise<TypeScript>
  /** The project's Prettier options, as its config file holds them. Prettier's defaults when absent. */
  prettier?: FormatOptions
}

/** Each platform's member package, loaded on first use. */
const PACKAGES: Record<NativePlatform, () => Promise<NativePackage>> = {
  ios: async () => (await import('./native/ios.gen')).NATIVE_PACKAGE,
  android: async () => (await import('./native/android.gen')).NATIVE_PACKAGE,
}

/** The member package a native platform's screens are emitted against, as data. */
export function nativePackage(platform: NativePlatform): Promise<NativePackage> {
  return PACKAGES[platform]()
}

/**
 * The screen's source, formatted with the Prettier options `tools.prettier` holds.
 * `options.filepath` names a Kotlin file's package.
 */
export async function emitScreen(
  spec: ScreenSpec,
  options: EmitOptions,
  tools: BrowserEmitTools,
): Promise<string> {
  const native =
    options.native === undefined && (spec.platform === 'ios' || spec.platform === 'android')
      ? await nativePackage(spec.platform)
      : options.native
  return emitWith(spec, native === undefined ? options : { ...options, native }, {
    format: tools.format,
    options: async () => tools.prettier ?? null,
    typescript: tools.typescript,
  })
}
