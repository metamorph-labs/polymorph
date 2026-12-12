import type { Plugin } from 'vite'

import { motionRuntimeValues } from './src/motion/runtime-values.ts'

/**
 * Writes `design/motion/motion.json` into a build as the values a page ships
 * (`motionRuntimeValues`), without the prose that describes each pattern.
 *
 * The motion engine imports the file whole and exports it cut to those values
 * (`MOTION_VALUES`). A bundler cannot drop part of a JSON module a default
 * import reads, so a build that bundles the file would carry the prose, about
 * four kilobytes, into every page that animates. A build that bundles the
 * engine's source adds this plugin: the engine's own, and the elements'
 * no-build files.
 */
export function motionRuntimeData(): Plugin {
  return {
    name: 'polymorph:motion-runtime-data',
    enforce: 'pre',
    transform(code, id) {
      if (!id.split('?')[0]?.endsWith('/design/motion/motion.json')) return null
      return {
        code: JSON.stringify(motionRuntimeValues(JSON.parse(code))),
        // The file is written anew on one line, so no position in it is a position in the source,
        // and it maps to none.
        map: { mappings: '' },
      }
    },
  }
}
