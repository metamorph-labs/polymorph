import { polymorphTheme } from '@polymorph/engine/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { THEME_OPTIONS } from './theme.config'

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
})
