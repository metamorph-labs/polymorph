import { polymorphTheme } from '@polymorph/engine/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { THEME_OPTIONS } from './theme.config'

/**
 * Outbound builds as an application that installs polymorph does: the React plugin, one copy of
 * React, and the engine's theme plugin, which compiles the pairings at build time and injects the
 * pre-paint script. The workspace packages export their source, so the scripts load this file
 * with Vite's `runner` config loader, which reads TypeScript the way the dev server does.
 */
export default defineConfig({
  plugins: [react(), polymorphTheme(THEME_OPTIONS)],
  resolve: { dedupe: ['react', 'react-dom'] },
})
