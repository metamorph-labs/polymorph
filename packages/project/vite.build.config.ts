import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vite'

const path = (file: string) => fileURLToPath(new URL(file, import.meta.url))

/**
 * The published build of `@polymorph/project`: `pnpm --filter @polymorph/project build`. One
 * entry for each JavaScript entry in the package's `exports` map.
 *
 * `@polymorph/theme` is inlined, as the engine's build inlines it: it is not published, and the
 * proposer runs its laws. So are the pure modules of `@polymorph/spec` and `@polymorph/registry`
 * the checker reads (the spec's validator and schema, the registry's shapes), as the screen core's
 * build inlines them, and the registry's exception audit, which the system work reads. `culori` and `zod`, which the theme imports, stay external. They are
 * the package's declared dependencies, so a consumer's package manager installs one copy of each.
 *
 * A module the two entries share is a chunk of its own.
 */
export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: {
        index: path('./src/index.ts'),
        propose: path('./src/propose.ts'),
      },
      formats: ['es'],
    },
    rollupOptions: {
      external: ['culori', /^culori\//, 'zod'],
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
      },
    },
  },
})
