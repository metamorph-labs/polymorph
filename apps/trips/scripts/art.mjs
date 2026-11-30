// Copies the shared Outbound picture set into the app: `node apps/trips/scripts/art.mjs <art-dir>`.
//
// The SVG files and the set's index are copied as they are. A file carries a view box and no size
// of its own, and Image draws it at its container's width and its own ratio.
import { copyFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { URL, fileURLToPath } from 'node:url'

const from = process.argv[2]
if (from === undefined) throw new Error('usage: node apps/trips/scripts/art.mjs <art-dir>')
const to = fileURLToPath(new URL('../src/art/', import.meta.url))

for (const name of readdirSync(from).filter((file) => file.endsWith('.svg'))) {
  copyFileSync(join(from, name), join(to, name))
}
copyFileSync(join(from, 'index.json'), join(to, 'index.json'))
