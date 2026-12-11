import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeAll } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'
import { toast } from '@polymorph/react-ui'

// A find or a wait on the page gives up after five seconds, not testing-library's one. A page
// drawn while the rest of the suite runs can take longer than a second to show a toast, a dialog
// or the next screen, and the test is about the state that arrives, not how soon.
configure({ asyncUtilTimeout: 5000 })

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
