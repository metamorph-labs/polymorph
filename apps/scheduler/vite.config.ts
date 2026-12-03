import { polymorphTheme } from '@polymorph/engine/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { THEME_OPTIONS } from './theme.config'

/**
 * Linden Desk builds as an application that installs polymorph does: the React plugin, one copy of
 * React, and the engine's theme plugin, which compiles the pairings at build time and injects the
 * pre-paint script.
 */
export default defineConfig({
  plugins: [react(), polymorphTheme(THEME_OPTIONS)],
  resolve: { dedupe: ['react', 'react-dom'] },
})
