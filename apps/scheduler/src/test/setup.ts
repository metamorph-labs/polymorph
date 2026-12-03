import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'
import { toast } from '@polymorph/react-ui'

beforeAll(() => {
  installTestTheme()
})

// Each test draws the whole app. What one drew is gone before the next begins. The address is
// not reset here: `open` sets it for the test that draws the app, and WebKit refuses a page more
// than 100 writes to its history in 10 seconds, counted over every test file the page runs.
afterEach(() => {
  // Toasts are module state: one test's toast would cover the next test's page.
  toast.dismiss()
  cleanup()
  window.localStorage.clear()
})
