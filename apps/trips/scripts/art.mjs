// Copies the shared Outbound picture set into the app: `node apps/trips/scripts/art.mjs <art-dir>`.
//
// Each SVG file gains a `width` and a `height` equal to its view box. The set's files carry a
// view box only, and a picture with no size of its own draws at nothing in Lightbox, which never
// draws a picture larger than its own size. Nothing else in a file changes.
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { URL, fileURLToPath } from 'node:url'

const from = process.argv[2]
if (from === undefined) throw new Error('usage: node apps/trips/scripts/art.mjs <art-dir>')
const to = fileURLToPath(new URL('../src/art/', import.meta.url))

for (const name of readdirSync(from).filter((file) => file.endsWith('.svg'))) {
  const source = readFileSync(join(from, name), 'utf8')
  const box = /^<svg ([^>]*?)viewBox="0 0 (\d+) (\d+)"/.exec(source)
  if (box === null) throw new Error(`${name} has no view box at the origin`)
  const [, , width, height] = box
  writeFileSync(
    join(to, name),
    source.replace('<svg ', `<svg width="${width}" height="${height}" `),
  )
}
copyFileSync(join(from, 'index.json'), join(to, 'index.json'))
