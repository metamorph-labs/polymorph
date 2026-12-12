import { polymorphTheme } from '@polymorph/engine/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { THEME_OPTIONS } from './theme.config.ts'

/**
 * Nightjar builds as an application that installs polymorph does: the React plugin, one copy of
 * React, and the engine's theme plugin, which compiles the pairings at build time and injects the
 * pre-paint script.
 * `DEMO_BASE` is the address the built app is served under, which is the root unless a build
 * names another.
 */
export default defineConfig({
  base: process.env.DEMO_BASE ?? '/',
  plugins: [react(), polymorphTheme(THEME_OPTIONS)],
  resolve: { dedupe: ['react', 'react-dom'] },
  // The first screen's code loads as React and a few smaller files, so no file passes Vite's
  // 500 kB notice. `maxSize` counts bytes before minifying. `$initial` leaves out code that loads
  // later, such as each code grammar, so it still loads only when a page needs it.
  build: {
    rolldownOptions: {
      output: {
        strictExecutionOrder: true,
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 2,
            },
            { name: 'app', tags: ['$initial'], maxSize: 1_500_000, priority: 1 },
          ],
        },
      },
    },
  },
})
