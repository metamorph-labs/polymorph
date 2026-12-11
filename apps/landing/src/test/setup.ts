import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeAll } from 'vitest'

import { toast } from '@polymorph/react-ui'

import { installTestTheme } from '@polymorph/engine/testing'

// A find or a wait on the page gives up after five seconds, not testing-library's one. A page
// drawn while the rest of the suite runs can take longer than a second to show a toast, a dialog
// or the next screen, and the test is about the state that arrives, not how soon.
configure({ asyncUtilTimeout: 5000 })

beforeAll(() => {
  installTestTheme()
})

// Each test draws the whole app. What one drew is gone before the next begins.
afterEach(() => {
  // The toasts are held outside React, so one test's would be drawn over the next.
  toast.dismiss()
  cleanup()
  window.localStorage.clear()
})
