import { dirname, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { build } from 'vite'

/**
 * Builds the screen page (`screen.html`) in memory and sends its files to the process that
 * started this one.
 *
 * The MCP server runs this as a child process the first time `render_screen` is called
 * (`docs/tooling.md`), and the published tools' build runs it to ship the page
 * (`packages/tools/scripts/build.mjs`). It is a separate process for two reasons. The server's
 * stdout is its protocol, and a build that printed one line there would disconnect the client.
 * The server also has a pinned dependency list with no bundler in it, and this program belongs to
 * the app that owns one.
 *
 * Nothing is written to disk. The build uses the docs site's own configuration, so the page is
 * resolved, aliased and transformed exactly as the site is. Its one input is the screen page, so
 * the rest of the site is not built, and it runs in the `screen` mode, in which the configuration
 * leaves out what only the site's pages carry (`SCREEN_MODE` in `vite.config.ts`).
 *
 * Beside the page it builds `measure.js`: the layout measure (`@polymorph/engine/testing`'s
 * `measure.ts`) alone, as a classic script that sets `polymorphMeasure`. `render_screen` adds it to
 * a page the project's own server serves (`url`), which carries no measure of its own.
 *
 * The files go over the process channel as `{ files: [{ name, body }] }`, or `{ error }` when
 * the build fails. The parent must start this program with an IPC channel and the `advanced`
 * serialization, which carries the bytes of a font without encoding them.
 */

const here = dirname(fileURLToPath(import.meta.url))

if (typeof process.send !== 'function') {
  process.stderr.write('screen.build.mjs sends the page to its parent process and has none.\n')
  process.exit(1)
}

try {
  const built = await build({
    root: here,
    configFile: resolve(here, 'vite.config.ts'),
    mode: 'screen',
    logLevel: 'silent',
    build: {
      write: false,
      // A string replaces the configuration's two inputs. An object would be merged with them.
      rolldownOptions: { input: resolve(here, 'screen.html') },
    },
  })

  // The measure imports nothing, so it builds alone, with none of the site's configuration.
  const measure = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      lib: {
        entry: resolve(here, '../../packages/engine/src/testing/measure.ts'),
        formats: ['iife'],
        name: 'polymorphMeasure',
        fileName: () => 'measure.js',
      },
    },
  })

  const files = [built, measure]
    .flatMap((result) => (Array.isArray(result) ? result : [result]))
    .flatMap((result) => result.output)
    .map((file) => ({
      name: file.fileName,
      body: file.type === 'chunk' ? file.code : file.source,
    }))

  process.send({ files }, () => process.exit(0))
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  process.send({ error: message }, () => process.exit(1))
}
