import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

beforeAll(() => {
  installTestTheme()
})

// Each test draws the whole app. What one drew is gone before the next begins.
afterEach(() => {
  cleanup()
  window.localStorage.clear()
  window.history.replaceState(null, '', '/')
})
