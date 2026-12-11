/**
 * Compiles recipes into modules a package ships: for each recipe a JavaScript
 * module that carries its class names and imports its stylesheet, after the
 * stylesheet of each recipe it composes from (`composed-once.mjs`).
 *
 * A package that ships its members as source (the Svelte vocabulary) leaves
 * the members for the application's compiler, and ships its recipes compiled
 * this way, so an application carries each recipe's rules once. An application
 * that compiled a recipe itself would write the rules of every recipe it
 * composes from into its stylesheet, once per member.
 *
 * The caller passes Vite's `build`, because this package installs nothing.
 */
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { composedOnce } from './composed-once.mjs'

/** The recipes' source tree. */
export const RECIPES_SRC = resolve(dirname(fileURLToPath(import.meta.url)), '../src')

/** A recipe's specifier, and the part of it that is its path under the recipes' tree. */
export const RECIPE_SPECIFIER = /^@polymorph\/recipes\/(.+\.module)\.css$/

const posix = (path) => path.split('\\').join('/')

/** A recipe's path under the recipes' tree, without its extension, or `null` for another file. */
function recipeOutput(file) {
  if (!file) return null
  const local = posix(relative(RECIPES_SRC, file.split('?')[0]))
  return local.startsWith('..') ? null : local.replace(/\.css$/, '')
}

/** Each built module imports the stylesheets the build lists for it, by relative path. */
function stylesheetImports() {
  return {
    name: 'polymorph:recipe-stylesheet-imports',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue
        const css = chunk.viteMetadata?.importedCss
        if (!css || css.size === 0) continue
        const from = dirname(chunk.fileName)
        const imports = [...css].map((file) => {
          const path = posix(relative(from, file))
          return `import '${path.startsWith('.') ? path : `./${path}`}';`
        })
        chunk.code = `${imports.join('\n')}\n${chunk.code}`
      }
    },
  }
}

/**
 * Writes each recipe in `recipes` (paths under the recipes' tree, as
 * `controls/button.module`) into `outDir`: `controls/button.module.js` and
 * `controls/button.css`, with every recipe they compose from.
 *
 * @param {typeof import('vite').build} build
 * @param {{ recipes: string[], outDir: string }} options
 */
export async function compileRecipes(build, { recipes, outDir }) {
  await build({
    configFile: false,
    root: resolve(RECIPES_SRC, '..'),
    logLevel: 'warn',
    plugins: [composedOnce(), stylesheetImports()],
    build: {
      outDir,
      emptyOutDir: false,
      cssCodeSplit: true,
      lib: {
        entry: Object.fromEntries(
          recipes.map((recipe) => [recipe, resolve(RECIPES_SRC, `${recipe}.css`)]),
        ),
        formats: ['es'],
      },
      rollupOptions: {
        output: {
          preserveModules: true,
          preserveModulesRoot: RECIPES_SRC,
          entryFileNames: (chunk) => `${recipeOutput(chunk.facadeModuleId) ?? '[name]'}.js`,
          // A compiled CSS Module is plain CSS, so its file drops the `.module`.
          assetFileNames: (asset) => {
            const original = asset.originalFileNames[0]
            const recipe =
              original === undefined
                ? null
                : recipeOutput(resolve(RECIPES_SRC, '..', original))
            const name = recipe === null ? (asset.names[0] ?? '[name][extname]') : `${recipe}.css`
            return name.replace(/\.module\.css$/, '.css')
          },
        },
      },
    },
  })
}
