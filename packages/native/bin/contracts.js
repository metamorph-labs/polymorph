#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createJiti } from 'jiti'

/**
 * `pnpm native:contracts [--check]` writes the native contracts for both
 * platforms:
 *
 * - Swift, into `platforms/ios/Sources/PolymorphUI/Generated/`: every native or
 *   adapted member's props and rendering protocol, the icon roles with their SF
 *   Symbols (the `ios` of each role in `design/icons.json`), the catalogue, the
 *   props the mapping cannot express, the states fixtures the member files
 *   declare, the defaults the specs name (`PMStrings`), the numbers the recipes
 *   write that the members read (`PMRecipe`) and the providers' brand marks.
 * - Kotlin, into `platforms/android/ui/src/generated/kotlin/dev/polymorph/ui/`:
 *   the same for Android, with each role's Material Symbols name (its
 *   `android`) and the vector that draws it, a composable for every member
 *   with a rendering, the defaults the specs name (`PMStrings`), the numbers
 *   the recipes write that the members read (`PMRecipe`) and the providers'
 *   brand marks.
 * - Each platform's member package as data, into `packages/spec/src/native/`:
 *   the contract and the members it draws, from the files above, which the
 *   screen emitter imports in a page, where it reads no file
 *   (`packages/spec/src/native-module.ts`).
 *
 * `--check` writes nothing and exits non-zero when a file on disk differs, for
 * either platform; the freshness laws (`packages/native/src/contracts.test.ts`,
 * `packages/native/src/kotlin.test.ts`, `packages/spec/src/native-module.test.ts`)
 * run the same comparison inside the suite.
 *
 * Plain JS loaded through `jiti`, like `packages/registry/bin/registry.js`, so
 * node runs it directly while the generators stay TypeScript.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

const args = process.argv.slice(2)
const check = args.includes('--check')
if (args.some((arg) => arg !== '--check')) {
  console.error('usage: pnpm native:contracts [--check]')
  process.exit(1)
}

const jiti = createJiti(import.meta.url)
const { loadRegistry } = await jiti.import(resolve(ROOT, 'packages/registry/src/cache.ts'))
const { fixturesIn, generateContracts, GENERATED, viewsIn } = await jiti.import(
  resolve(ROOT, 'packages/native/src/contracts.ts'),
)
const { generateKotlinContracts, KOTLIN_GENERATED } = await jiti.import(
  resolve(ROOT, 'packages/native/src/kotlin.ts'),
)
const {
  readDeclaredTypes,
  readIconSymbols,
  readKotlinDeclaredTypes,
  readKotlinMembers,
  readMaterialSymbols,
  readMemberSources,
  readRecipes,
  staleFiles,
  writeGenerated,
} = await jiti.import(resolve(ROOT, 'packages/native/src/disk.ts'))
const { NATIVE_FILES, nativePackageOf } = await jiti.import(
  resolve(ROOT, 'packages/spec/src/emit-native.ts'),
)
const { NATIVE_MODULES, nativeModule } = await jiti.import(
  resolve(ROOT, 'packages/spec/src/native-module.ts'),
)

const registry = loadRegistry(ROOT)
const targets = [
  {
    dir: GENERATED,
    set: generateContracts(
      registry,
      fixturesIn(readMemberSources(ROOT)),
      readIconSymbols(ROOT),
      readDeclaredTypes(ROOT),
      readRecipes(ROOT),
      viewsIn(readMemberSources(ROOT)),
    ),
  },
  {
    dir: KOTLIN_GENERATED,
    set: generateKotlinContracts(
      registry,
      readKotlinMembers(ROOT),
      readMaterialSymbols(ROOT),
      readKotlinDeclaredTypes(ROOT),
      readRecipes(ROOT),
    ),
  },
]

/** A generated file's text, by its path from the root, from the sets above. */
const generated = (path) => {
  const target = targets.find(({ dir }) => path.startsWith(`${dir}/`))
  const text = target?.set.files[path.slice(`${target?.dir}/`.length)]
  if (text === undefined) throw new Error(`native-contracts: nothing generated at ${path}`)
  return text
}
const modules = Object.entries(NATIVE_MODULES).map(([platform, path]) => ({
  path,
  text: nativeModule(
    nativePackageOf(platform, {
      contract: generated(NATIVE_FILES[platform].contract),
      drawn: generated(NATIVE_FILES[platform].drawn),
    }),
  ),
}))

if (check) {
  const stale = [
    ...targets.flatMap(({ dir, set }) => staleFiles(ROOT, set.files, dir)),
    ...modules
      .filter(
        ({ path, text }) =>
          !existsSync(resolve(ROOT, path)) || readFileSync(resolve(ROOT, path), 'utf8') !== text,
      )
      .map(({ path }) => path),
  ]
  if (stale.length > 0) {
    console.error(
      `native-contracts: stale, run \`pnpm native:contracts\`:\n  ${stale.join('\n  ')}`,
    )
    process.exit(1)
  }
  console.error('native-contracts: every generated file is current')
} else {
  for (const { dir, set } of targets) {
    writeGenerated(ROOT, set.files, dir)
    console.error(
      `native-contracts: ${set.members.length} members, ${set.unsupported.length} unsupported props, ` +
        `${Object.keys(set.files).length} files written to ${dir}`,
    )
  }
  for (const { path, text } of modules) {
    mkdirSync(dirname(resolve(ROOT, path)), { recursive: true })
    writeFileSync(resolve(ROOT, path), text)
  }
  console.error(
    `native-contracts: the member packages as data written to ${modules.map(({ path }) => path).join(', ')}`,
  )
}
