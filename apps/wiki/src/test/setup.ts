import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll } from 'vitest'

import { toast } from '@polymorph/react-ui'

import { installTestTheme } from '@polymorph/engine/testing'

beforeAll(() => {
  installTestTheme()
})

// Each test draws the whole app. What one drew is gone before the next begins. The address is
// not reset here: `open` sets it for the test that draws the app, and WebKit refuses a page more
// than 100 writes to its history in 10 seconds, counted over every test file the page runs.
afterEach(() => {
  // The toasts are held outside React, so one test's would be drawn over the next.
  toast.dismiss()
  cleanup()
  window.localStorage.clear()
})
