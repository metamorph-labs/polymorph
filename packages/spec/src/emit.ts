import { format, resolveConfig } from 'prettier'
import ts from 'typescript'

import { emitWith, type EmitOptions } from './emit-core'
import type { ScreenSpec } from './schema'

/**
 * Spec to code, in node: the entry the command line, the MCP server and the tests call.
 *
 * The emitters are in `emit-core.ts` and the modules it names, and take their formatter and
 * TypeScript as arguments. This entry passes Prettier, the consumer's Prettier config beside the
 * file that will be written, and TypeScript. `emit-browser.ts` is the same for a page.
 */

export {
  ELEMENTS_UNEMITTED,
  EMITTED_MARKER,
  IMPORT_SOURCE,
  SOLID_IMPORT_SOURCE,
  UnemittedFrameworkError,
} from './emit-core'
export type { EmitOptions, EmitTools, Formatter } from './emit-core'

/** The screen's source, formatted with the Prettier config that governs `options.filepath`. */
export async function emitScreen(spec: ScreenSpec, options: EmitOptions = {}): Promise<string> {
  return emitWith(spec, options, {
    format,
    // Uncached, because a long-lived caller such as the MCP server would otherwise keep using the
    // config a project had when its first screen was emitted.
    options: async (filepath) => (filepath ? resolveConfig(filepath, { useCache: false }) : null),
    typescript: async () => ts,
  })
}
