import 'virtual:polymorph/theme'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { setMode } from '@polymorph/engine/runtime'

import { App } from './App'

// The desk opens light the first time, whatever the device prefers. The theme's own default
// follows the device, and the build has no setting for an app's default mode, so the app makes
// the choice once and Settings changes it from then on.
const MODE_MARK = 'linden-desk:mode-chosen'
try {
  if (window.localStorage.getItem(MODE_MARK) === null) {
    setMode('light')
    window.localStorage.setItem(MODE_MARK, '1')
  }
} catch {
  // Without storage the theme's default stands.
}

const root = document.getElementById('root')
if (!root) throw new Error('scheduler: #root missing from index.html')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
