import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, extname, relative, resolve } from 'node:path'

import {
  compileIcons,
  iconFaultLines,
  iconsModule,
  iconsTypeScriptModule,
} from '@polymorph/engine/icons'

/**
 * `polymorph icons <declaration>`: a brand's icon declaration, checked against the rules a
 * drawing follows (`design/icons.md`), and with `--out` written as the module that registers it.
 *
 * The compiler is the engine's (`@polymorph/engine/icons`), which the engine's Vite plugin also
 * runs, so this verb and a build answer a declaration alike. It is for an app the plugin does
 * not build: a Next.js or Angular app imports the TypeScript module, and a page with no build
 * loads the JavaScript one beside `polymorph.js`. The verb opens only the declaration it is named
 * and the SVG files that declaration names.
 */

export interface IconsFlags {
  out?: string
  /** `ts` or `js`. Omitted, a `.js` or `.mjs` file is JavaScript and any other is TypeScript. */
  format?: string
  /** Where the module imports `defineIcons` from. */
  from?: string
}

interface IconsCli {
  root: string
  out: (line: string) => void
}

const FORMATS = ['ts', 'js'] as const
type Format = (typeof FORMATS)[number]

/** Where each format imports `defineIcons` from when `--from` is not given. */
const DEFAULT_FROM: Record<Format, string> = {
  ts: '@polymorph/engine',
  js: './polymorph.js',
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

export function iconsCommand(cli: IconsCli, items: string[], flags: IconsFlags): { code: number } {
  const [declaration, ...extra] = items
  if (declaration === undefined || extra.length > 0) {
    cli.out(
      'polymorph icons: name one icon declaration, such as `polymorph icons design/icons.json`',
    )
    return { code: 2 }
  }
  const format =
    flags.format ??
    (flags.out !== undefined && ['.js', '.mjs'].includes(extname(flags.out)) ? 'js' : 'ts')
  if (!(FORMATS as readonly string[]).includes(format)) {
    cli.out(`polymorph icons: --format is \`ts\` or \`js\`, not "${format}"`)
    return { code: 2 }
  }

  // Paths from the consumer's root, so a fault names each file as the command line does.
  const read = (path: string) => {
    const absolute = resolve(cli.root, path)
    return existsSync(absolute) ? readFileSync(absolute, 'utf8') : null
  }
  const file = relative(cli.root, resolve(cli.root, declaration)) || declaration
  const compiled = compileIcons({ file, text: read(file) }, read)
  if (compiled.faults.length > 0) {
    cli.out(
      `polymorph icons: ${file} does not compile — ` +
        `${plural(compiled.faults.length, 'fault', 'faults')}`,
    )
    for (const line of iconFaultLines(compiled.faults)) cli.out(`  ${line}`)
    return { code: 1 }
  }

  const own = new Set(compiled.names)
  const roles = Object.keys(compiled.drawings)
    .filter((name) => !own.has(name))
    .sort()
  const drawn =
    `${plural(roles.length, 'house role', 'house roles')}` +
    `${roles.length === 0 ? '' : ` (${roles.join(', ')})`} and ` +
    `${plural(compiled.names.length, 'icon of the brand’s own', 'icons of the brand’s own')}` +
    `${compiled.names.length === 0 ? '' : ` (${compiled.names.join(', ')})`}`
  if (flags.out === undefined) {
    cli.out(`polymorph icons: ${file} is lawful, and draws ${drawn}.`)
    return { code: 0 }
  }

  const from = flags.from ?? DEFAULT_FROM[format as Format]
  const header = [
    `The brand's icons, from ${file}, registered as this module loads. Written by`,
    `\`polymorph icons ${file} --out ${flags.out}\`: write it again after the declaration or a`,
    'drawing changes. Never edit it by hand.',
  ]
  const text =
    format === 'ts'
      ? iconsTypeScriptModule(compiled, header, from)
      : iconsModule(compiled.drawings, from, header)
  const out = resolve(cli.root, flags.out)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, text, 'utf8')
  cli.out(`polymorph icons: wrote ${flags.out}, which draws ${drawn}.`)
  return { code: 0 }
}
